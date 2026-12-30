// One SQLite Durable Object per browser installation and authenticated account.
// Web Push carries no payload. Only the receiving device knows the notification text.
const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const encode = value => b64(new TextEncoder().encode(JSON.stringify(value)));
const curve = {name:'ECDSA',namedCurve:'P-256'};
const providers = /^(?:fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|(?:[a-z0-9-]+\.)*push\.apple\.com|(?:[a-z0-9-]+\.)*notify\.windows\.com)$/;
function validEndpoint(value){
  try {
    const u=new URL(value);
    return typeof value==='string' && value.length<=4096 && u.protocol==='https:' &&
      !u.username && !u.password && !u.port && !u.hash && providers.test(u.hostname) && u.pathname.length>1;
  } catch { return false }
}
export class ReminderClock {
  constructor(state){ this.state=state; this.db=state.storage }
  async fetch(req){
    const input=await req.json();
    return this.state.blockConcurrencyWhile(async()=>{
      if(input.action==='stop'){
        await this.db.deleteAlarm();
        await this.db.delete('queue');
        return Response.json({ok:true});
      }
      if(input.action==='key'){
        let key=await this.db.get('signing');
        if(!key){
          const pair=await crypto.subtle.generateKey(curve,true,['sign','verify']);
          key={pub:b64(await crypto.subtle.exportKey('raw',pair.publicKey)),jwk:await crypto.subtle.exportKey('jwk',pair.privateKey)};
          await this.db.put('signing',key);
        }
        return Response.json({key:key.pub});
      }
      const {times,endpoint}=input;
      if(input.action!=='set'||!validEndpoint(endpoint)||!Array.isArray(times)||times.length>6000||
         !times.every(t=>Number.isSafeInteger(t)&&t>0&&t<8640000000000000)||!await this.db.get('signing'))
        return new Response(null,{status:400});
      const now=Date.now();
      const pending=[...new Set(times.filter(t=>t>now))].sort((a,b)=>a-b);
      await this.db.transaction(async tx=>{
        if(pending.length){
          await tx.put('queue',{endpoint,times:pending,contact:new URL(req.url).origin});
          await tx.setAlarm(pending[0]);
        }else{
          await tx.delete('queue');
          await tx.deleteAlarm();
        }
      });
      return Response.json({count:pending.length});
    });
  }
  async alarm(){
    const q=await this.db.get('queue');
    if(!q)return;
    const now=Date.now();
    if(q.times[0]>now)return this.db.setAlarm(q.times[0]);
    let expired=false;
    if(q.times.some(t=>t<=now && now-t<180000)){
      const key=await this.db.get('signing');
      const priv=await crypto.subtle.importKey('jwk',key.jwk,curve,false,['sign']);
      const body=encode({typ:'JWT',alg:'ES256'})+'.'+encode({aud:new URL(q.endpoint).origin,exp:Math.floor(now/1000)+3600,sub:q.contact});
      const signature=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},priv,new TextEncoder().encode(body));
      const r=await fetch(q.endpoint,{method:'POST',redirect:'manual',signal:AbortSignal.timeout(9000),
        headers:{Authorization:'vapid t='+body+'.'+b64(signature)+', k='+key.pub,TTL:'120',Urgency:'high'},body:new Uint8Array()}).catch(()=>({ok:false,status:503}));
      expired=[404,410].includes(r.status);
      if(!r.ok&&!expired && (r.status===429||r.status>=500)) {
        if(Date.now()-q.times[0]<140000)return this.db.transaction(async tx=>{
          const live=await tx.get('queue');
          if(live?.endpoint===q.endpoint && live.times[0]===q.times[0])await tx.setAlarm(Date.now()+30000);
        });
      }
    }
    await this.db.transaction(async tx=>{
      const live=await tx.get('queue');
      if(!live||live.endpoint!==q.endpoint)return;
      live.times=expired?[]:live.times.filter(t=>t>now);
      if(live.times.length){await tx.put('queue',live);await tx.setAlarm(live.times[0])}
      else {await tx.delete('queue');await tx.deleteAlarm()}
    });
  }
}
