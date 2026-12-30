export {ReminderClock} from './reminders.mjs';
import {validateSnapshot} from '../sync/model.mjs';
const MAX=800000, enc=new TextEncoder(), dec=new TextDecoder();
const b64=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const cookie=(name,value,age)=>'__Host-dc_'+name+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+age;
const clear=name=>cookie(name,'',0);
const parse=req=>Object.fromEntries((req.headers.get('cookie')||'').split(/;\s*/).filter(x=>x.includes('=')).map(x=>[x.slice(0,x.indexOf('=')),x.slice(x.indexOf('=')+1)]));
function response(body,status=200,cookies=[],extra={}){
  const h=new Headers({'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'same-origin',...extra});
  for(const c of cookies)h.append('set-cookie',c);
  return new Response(body,{status,headers:h});
}
const json=(body,status=200,cookies=[])=>response(JSON.stringify(body),status,cookies,{'content-type':'application/json; charset=utf-8'});
const redirect=(url,cookies=[])=>response(null,303,cookies,{location:url});
const sessionCookies=t=>[cookie('access',t.access_token,Math.max(1,Math.min(86400,Number(t.expires_in)||3600))),cookie('refresh',t.refresh_token,60*60*24*30)];
class AuthError extends Error{}
const checkTokens=t=>{if(!t||!/^[-_.A-Za-z0-9]+$/.test(t.access_token||'')||!/^[-_.A-Za-z0-9]+$/.test(t.refresh_token||'')||t.access_token.length>3900||t.refresh_token.length>3900)throw new AuthError();return t};
export function makePublicHandler(requestAuth=fetch){
  return async (req,env)=>{
    const url=new URL(req.url), path=url.pathname, cookies=parse(req);
    const base=env.SUPABASE_URL?.replace(/\/$/,'');
    const originOK=req.headers.get('origin')===url.origin;
    const call=(p,{token,method='GET',body,prefer}={})=>requestAuth(base+p,{method,redirect:path==='/api/reminders'?'manual':'error',headers:{apikey:env.SUPABASE_PUBLISHABLE_KEY,accept:'application/json',...(token?{authorization:'Bearer '+token}:{}),...(body?{'content-type':'application/json'}:{}),...(prefer?{prefer}:{})},...(body?{body:JSON.stringify(body)}:{})});
    const tokenExchange=async (type,body)=>{
      const res=await call('/auth/v1/token?grant_type='+type,{method:'POST',body});
      if(res.status===400||res.status===401||res.status===403)throw new AuthError();
      if(!res.ok)throw Error('Auth unavailable');
      return checkTokens(await res.json());
    };
    const getUser=async token=>{
      if(!token)return null;
      const r=await call('/auth/v1/user',{token});
      if(r.status===401||r.status===403)return null;
      if(!r.ok)throw Error('Auth unavailable');
      const u=await r.json();
      if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(u.id||'')||u.is_anonymous===true||u.role!=='authenticated'||!u.identities?.some(i=>i.provider==='google'))throw new AuthError();
      return u;
    };
    const session=async ()=>{
      let token=cookies['__Host-dc_access'], refreshed=[];
      let user=await getUser(token);
      if(!user){
        if(!cookies['__Host-dc_refresh'])throw new AuthError();
        const t=await tokenExchange('refresh_token',{refresh_token:cookies['__Host-dc_refresh']});
        token=t.access_token;user=await getUser(token);refreshed=sessionCookies(t);
      }
      if(!user)throw new AuthError();
      return {token,user,refreshed,account:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(base+'|'+user.id))),b=>b.toString(16).padStart(2,'0')).join('')};
    };
    const read=async s=>{
      const r=await call('/rest/v1/daycirclet_snapshots?select=revision,snapshot&user_id=eq.'+s.user.id,{token:s.token});
      if(!r.ok)throw Error('Read failed');
      const rows=await r.json();
      return rows.length?{revision:rows[0].revision,snapshot:validateSnapshot(rows[0].snapshot)}:{revision:0,snapshot:null};
    };
    let s;
    try{
      if(path==='/app/sw.js'&&req.method==='GET')return env.ASSETS.fetch(req);
      if(path==='/api/reminders'){
        if(!originOK||req.method!=='POST'||req.headers.get('content-type')!=='application/json')return json({},403);
        if(!req.body||Number(req.headers.get('content-length'))>110000)return json({},413);
        const stream=req.body.getReader(),decoder=new TextDecoder();
        let size=0,raw='';
        while(true){
          const {done,value}=await stream.read();
          if(done)break;
          size+=value.byteLength;
          if(size>110000){await stream.cancel();return json({},413)}
          raw+=decoder.decode(value,{stream:true});
        }
        s=await session();
        const input=JSON.parse(raw+decoder.decode());
        if(input.account!==s.account||!/^[a-f0-9-]{36}$/.test(input.device))return json({},403,s.refreshed);
        const clock=env.REMINDERS.get(env.REMINDERS.idFromName(s.account+':'+input.device));
        const result=await clock.fetch(new Request(url.origin+'/clock',{method:'POST',body:JSON.stringify(input)}));
        return json(result.ok?await result.json():{},result.status,s.refreshed);
      }
      // Public guide is a static subtree only. Do not resolve an account or query Supabase.
      if(path==='/guide')return ['GET','HEAD'].includes(req.method)?redirect('/guide/'):response('Method not allowed',405);
      if(path.startsWith('/guide/')&&path.split('/').every(part=>/^[A-Za-z0-9_.-]*$/.test(part)&&part!=='.'&&part!=='..')){
        if(!['GET','HEAD'].includes(req.method))return response('Method not allowed',405);
        return env.ASSETS.fetch(req);
      }
      // Guest assets never use account cookies or database.
      if(/^\/landing\/films\/(clock|bulk|meta|ai|linked|center|deletion|scheduleDelete|todo|template|repeat|calendar|category|alerts|insights|settings)\.(mp4|webp)$/.test(path))return env.ASSETS.fetch(req);
      if(['/manifest.webmanifest','/landing/icon-512.png','/landing/icon.png','/landing/theme.css','/landing/motion.js','/landing/showcase-runner.js','/landing/showcase-player.js','/landing/neon-orbit.webp','/landing/product-tablet.webp','/landing/product-phone.webp','/landing/product-analysis.webp','/landing/product-desktop.webp','/showcase','/showcase/','/showcase/index.html','/blank','/blank/','/blank/index.html','/demo','/demo/','/demo/index.html','/sync/model.mjs','/sync/public-client.mjs'].includes(path))return env.ASSETS.fetch(req);
      // Marketing pages resolve only the CTA from the authenticated session, never planner data.
      if(path==='/'||/^\/[abd](?:\/|\/index\.html)?$/.test(path)){
        if(!['GET','HEAD'].includes(req.method))return response('Method not allowed',405);
        const target=path==='/'?'/':path.slice(0,2)+'/';
        const asset=await env.ASSETS.fetch(new Request(new URL(target,url),{method:'GET'}));
        if(!asset.ok)return response('Page not available',503);
        let refreshed=[], signedIn=false;
        if(base&&/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(base)&&env.SUPABASE_PUBLISHABLE_KEY&&(cookies['__Host-dc_access']||cookies['__Host-dc_refresh'])){
          try{const active=await session();signedIn=true;refreshed=active.refreshed;}
          catch(e){if(e instanceof AuthError)refreshed=[clear('access'),clear('refresh')];}
        }
        if(path==='/'&&url.searchParams.get('launch')==='app'&&signedIn)return redirect('/app/',refreshed);
        const cta=signedIn?'<div class="account-entry"><a class="cta" href="/app/">내 플래너 열기</a><form method="post" action="/api/auth/login" class="account-switch"><button type="submit">새 계정 만들기 · 다른 Google 계정</button></form></div>':'<form method="post" action="/api/auth/login"><button class="cta" type="submit">Google로 시작하기</button></form>';
        return response(req.method==='HEAD'?null:(await asset.text()).replace('<!--DC_CTA-->',cta),200,refreshed,{'content-type':'text/html; charset=utf-8'});
      }
      if(!path.startsWith('/api/')&&!['/app','/app/','/app/index.html','/app.html'].includes(path))return response('Not found',404);
      if(!base||!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(base)||!env.SUPABASE_PUBLISHABLE_KEY)return json({error:'Not configured'},503);
      if(path==='/api/auth/login'&&req.method==='POST'){
        if(!originOK)return json({error:'Forbidden'},403);
        const verifier=b64(crypto.getRandomValues(new Uint8Array(32)));
        const challenge=b64(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(verifier))));
        const target=new URL(base+'/auth/v1/authorize');
        target.search=new URLSearchParams({provider:'google',redirect_to:url.origin+'/api/auth/callback',code_challenge:challenge,code_challenge_method:'s256',scopes:'openid email profile',prompt:'select_account'});
        return redirect(target.href,[cookie('pkce',verifier,600)]);
      }
      if(path==='/api/auth/callback'&&req.method==='GET'){
        const code=url.searchParams.get('code'),verifier=cookies['__Host-dc_pkce'];
        if(!code||!verifier)return redirect('/?auth=failed',[clear('pkce')]);
        try{
          const t=await tokenExchange('pkce',{auth_code:code,code_verifier:verifier});
          if(!await getUser(t.access_token))throw new AuthError();
          return redirect('/app/',[clear('pkce'),...sessionCookies(t)]);
        }catch{return redirect('/?auth=failed',[clear('pkce')])}
      }
      if(path==='/api/auth/logout'&&req.method==='POST'){
        if(!originOK)return json({error:'Forbidden'},403);
        try{s=await session();await call('/auth/v1/logout?scope=local',{method:'POST',token:s.token})}catch{}
        return redirect('/',[clear('access'),clear('refresh'),clear('pkce')]);
      }
      if(req.method!=='GET'&&!(path==='/api/sync'&&req.method==='PUT'))return json({error:'Method not allowed'},405);
      if(path==='/api/sync'&&req.method==='PUT'&&(!originOK||!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||'')))return json({error:'Forbidden'},403);
      s=await session();
      if(path==='/app/'||path==='/app'||path==='/app/index.html'||path==='/app.html'){
        const asset=await env.ASSETS.fetch(new Request(new URL('/app/',url),{method:'GET'}));
        if(!asset.ok)return response('App not available',503,s.refreshed);
        return response((await asset.text()).replaceAll('DC_ACCOUNT_PLACEHOLDER',s.account),200,s.refreshed,{'content-type':'text/html; charset=utf-8'});
      }
      if(path==='/api/session')return json({connected:true,account:s.account},200,s.refreshed);
      if(path!=='/api/sync')return json({error:'Not found'},404,s.refreshed);
      if(req.method==='GET')return json({account:s.account,...await read(s)},200,s.refreshed);
      const reader=req.body?.getReader();if(!reader)return json({error:'Invalid body'},400,s.refreshed);
      let size=0;const chunks=[];
      while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>MAX){await reader.cancel();return json({error:'Too large'},413,s.refreshed)}chunks.push(value)}
      const bytes=new Uint8Array(size);let off=0;for(const c of chunks){bytes.set(c,off);off+=c.length}
      let body;try{body=JSON.parse(dec.decode(bytes));validateSnapshot(body.snapshot);if(!Number.isSafeInteger(body.baseRevision)||body.baseRevision<0||body.baseRevision>=Number.MAX_SAFE_INTEGER)throw Error()}catch{return json({error:'Invalid snapshot'},400,s.refreshed)}
      if(body.account!==s.account)return json({error:'Account changed'},403,s.refreshed);
      const revision=body.baseRevision+1, snapshot=body.snapshot;
      const row={revision,snapshot,updated_at:new Date().toISOString()};
      const res=body.baseRevision===0
        ? await call('/rest/v1/daycirclet_snapshots?on_conflict=user_id',{token:s.token,method:'POST',body:{...row,user_id:s.user.id},prefer:'resolution=ignore-duplicates,return=representation'})
        : await call('/rest/v1/daycirclet_snapshots?user_id=eq.'+s.user.id+'&revision=eq.'+body.baseRevision,{token:s.token,method:'PATCH',body:row,prefer:'return=representation'});
      if(!res.ok)throw Error('Write failed');
      if(!(await res.json()).length)return json({account:s.account,...await read(s)},409,s.refreshed);
      return json({account:s.account,revision,snapshot},200,s.refreshed);
    }catch(e){
      if(e instanceof AuthError)return path.startsWith('/app')?redirect('/?auth=required',[clear('access'),clear('refresh')]):json({error:'Authentication required'},401);
      return json({error:'Temporary service failure'},503,s?.refreshed||[]);
    }
  };
}
export default {fetch:makePublicHandler()};
