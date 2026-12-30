import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ReminderClock} from '../server/reminders.mjs';
import {makePublicHandler} from '../server/public-worker.mjs';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const endpoint='https://web.push.apple.com/Q123';
function mock(){
  const store=new Map();
  const db={get:k=>structuredClone(store.get(k)),put:(k,v)=>store.set(k,structuredClone(v)),delete:k=>store.delete(k),setAlarm:t=>store.set('at',t),deleteAlarm:()=>store.delete('at'),transaction:fn=>fn(db)};
  const clock=new ReminderClock({storage:db,blockConcurrencyWhile:fn=>fn()});
  const call=(action,times,url=endpoint)=>clock.fetch(new Request('https://example.org/clock',{method:'POST',body:JSON.stringify({action,times,endpoint:url})}));
  return {db,clock,call};
}
test('device public key persists, replacement, cancellation, isolation and validation',async()=>{
 const {db,call}=mock(),now=Date.now()+60000;
 const key=async()=> (await (await call('key')).json()).key;
 const a=await key();assert.equal(a,await key());assert.equal(a.length,87);
 assert.notEqual(a,(await (await mock().call('key')).json()).key);
 assert.equal((await call('set',[now],'https://example.org/push')).status,400);
 assert.equal((await call('set',[now],'https://web.push.apple.com.evil.invalid/push')).status,400);
 await call('set',[now+5,now,now,1]);assert.equal(db.get('at'),now);
 await call('set',[now+500]);assert.equal(db.get('at'),now+500);
 await call('set',[]);assert.equal(db.get('at'),undefined);
 await call('set',[now]);await call('stop');assert.equal(db.get('queue'),undefined);
});
test('signed empty push, next alarm, expired endpoint',async t=>{
 const {db,clock,call}=mock();await call('key');
 const now=Date.now();await call('set',[now+1000,now+5000]);
 t.mock.method(Date,'now',()=>now+1100);
 let status=201;
 const send=t.mock.method(globalThis,'fetch',async(url,opt)=>new Response(null,{status}));
 await clock.alarm();assert.equal(db.get('at'),now+5000);
 const [url,opt]=send.mock.calls[0].arguments;
 assert.equal(url,endpoint);assert.equal(opt.body.length,0);
 const [header,payload,sig]=opt.headers.Authorization.split('t=')[1].split(',')[0].split('.');
 assert.equal(JSON.parse(Buffer.from(payload,'base64url')).aud,'https://web.push.apple.com');
 const pub=await crypto.subtle.importKey('raw',Buffer.from(db.get('signing').pub,'base64url'),{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
 assert.ok(await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},pub,Buffer.from(sig,'base64url'),Buffer.from(header+'.'+payload)));
 status=410;Date.now.mock.mockImplementation(()=>now+5100);await clock.alarm();assert.equal(db.get('queue'),undefined);
});
test('wrong origin or account rejected without planner reads or writes',async()=>{
 const handler=makePublicHandler(async url=>{assert.ok(url.endsWith('/auth/v1/user'));return Response.json({id:'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',role:'authenticated',identities:[{provider:'google'}]})});
 for(const origin of ['https://another.invalid','https://example.org']){
 const res=await handler(new Request('https://example.org/api/reminders',{method:'POST',body:'{}',headers:{origin,'content-length':'2','content-type':'application/json',cookie:'__Host-dc_access=test'}}),{SUPABASE_URL:'https://example.org'});
 assert.equal(res.status,403)}
});
test('locked/background push uses local details only for current subscription',async()=>{
 let push,received,sub=endpoint;
 const self={addEventListener:(type,cb)=>{if(type==='push')push=cb},registration:{pushManager:{getSubscription:()=>({endpoint:sub})},showNotification:(...args)=>received=args}};
 const caches={open:()=>({match:()=>Response.json({endpoint,entries:[{at:Date.now(),title:'통계 복습',body:'10분 전'}]})})};
 vm.runInNewContext(readFileSync(new URL('../push/sw.js',import.meta.url),'utf8'),{self,caches});
 await push({waitUntil:p=>p});assert.equal(received[0],'통계 복습');
 sub='new';await push({waitUntil:p=>p});assert.equal(received[0],'daycirclet');
});
