import {test} from 'node:test';
import assert from 'node:assert/strict';
import {capture,mergeSnapshots,storageUpdates,KEYS,EMPTY} from '../sync/model.mjs';
import {makeHandler,verifyAccess} from '../server/worker.mjs';
import {webcrypto} from 'node:crypto';
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const day=(id,title='')=>({id,label:id,items:title?[{title,s:9,e:10,cat:'school'}]:[],studyPlan:[],meal:'',note:'',outfit:'',special:false});
const snap=(...days)=>({schema:1,days:Object.fromEntries(days.map(d=>[d.id,d])),settings:{}});
const a='2026-12-23',b='2026-12-24';
const storage=values=>({getItem:k=>Object.hasOwn(values,k)?values[k]:null});
test('capture skips empty dates and keeps metadata, settings',()=>{
 const d={...day(a),meal:'아침: 토스트',outfit:'셔츠'};
 const captured=capture(storage({[KEYS.days]:JSON.stringify([d,day(b)]),[KEYS.animation]:'false'}));
 assert.deepEqual(captured,snap(d) && {...snap(d),settings:{animation:false}});
});
test('independent date changes merge',()=>{
 const x=mergeSnapshots(EMPTY,snap(day(a,'수업')),snap(day(b,'과제')));
 assert.equal(x.conflicts.length,0);assert.equal(Object.keys(x.snapshot.days).length,2);
});
test('same date conflict preserves both and requires resolution',()=>{
 const base=snap(day(a,'강의')),local=snap(day(a,'공부')),remote=snap(day(a,'시험'));
 const x=mergeSnapshots(base,local,remote);assert.equal(x.conflicts.length,1);
 assert.deepEqual(x.conflicts[0].local,local.days[a]);assert.deepEqual(x.conflicts[0].remote,remote.days[a]);
 assert.deepEqual(mergeSnapshots(base,local,remote,{['days:'+a]:'remote'}).snapshot,remote);
});
test('deletion is propagated and does not resurrect old schedule',()=>{
 const base=snap(day(a,'강의'));assert.deepEqual(mergeSnapshots(base,EMPTY,base).snapshot,EMPTY);
 const raw=storage({[KEYS.days]:JSON.stringify([day(a,'강의'),day(b)])});
 const applied=storageUpdates(raw,EMPTY);
 assert.equal(JSON.parse(applied[KEYS.days]).length,2);
 assert.equal(capture(storage(applied)).days[a],undefined);
});
test('delete vs edit is conflict',()=>assert.equal(mergeSnapshots(snap(day(a,'강의')),EMPTY,snap(day(a,'시험'))).conflicts.length,1));
test('offline edits and independent cloud updates merge on reconnect',()=>{
 const base=snap(day(a,'강의')),local=snap(day(a,'과제')),remote=snap(day(a,'강의'),day(b,'시험'));
 assert.deepEqual(mergeSnapshots(base,local,remote).snapshot,snap(day(a,'과제'),day(b,'시험')));
});
test('first device with no local data preserves cloud',()=>assert.deepEqual(mergeSnapshots(EMPTY,EMPTY,snap(day(a,'수업'))).snapshot,snap(day(a,'수업'))));
test('device-local permissions never overwritten',()=>{
 const updates=storageUpdates(storage({}),EMPTY);
 assert.equal(Object.hasOwn(updates,'planner_notifications_v1'),false);
 assert.equal(Object.hasOwn(updates,'planner_alert_fired_v1'),false);
});
function fakeDB(){
 const rows=new Map();
 return {prepare(sql){return {bind(...args){return {
 async first(){return rows.get(args[0])||null},
 async run(){if(sql.startsWith('INSERT')){const [owner,payload]=args;if(rows.has(owner))return {meta:{changes:0}};rows.set(owner,{revision:1,payload});}
 else {const [payload,owner,rev]=args;const row=rows.get(owner);if(!row||row.revision!==rev)return {meta:{changes:0}};rows.set(owner,{revision:rev+1,payload});}return {meta:{changes:1}}}
 }}}}};
}
const env={DB:fakeDB(),TEAM_DOMAIN:'https://test.cloudflareaccess.com',POLICY_AUD:'test',ALLOWED_EMAILS:'test@example.com'};
const handle=makeHandler(async req=>{const owner=req.headers.get('x-test-owner');if(!owner)throw Error();return {owner}});
const req=(method,owner,body,origin='https://example.com')=>new Request('https://example.com/api/sync',{method,headers:{...(owner?{'x-test-owner':owner}:{}),origin,'content-type':'application/json'},body:body?JSON.stringify(body):undefined});
test('API requires auth, same-origin and matching account',async()=>{
 assert.equal((await handle(req('GET'),env)).status,401);
 assert.equal((await handle(req('PUT','one',{account:'one',baseRevision:0,snapshot:EMPTY},'https://other.test'),env)).status,403);
 assert.equal((await handle(req('PUT','one',{account:'two',baseRevision:0,snapshot:EMPTY}),env)).status,403);
});
test('CAS rejects stale revision and isolates authenticated accounts',async()=>{
 const initial=snap(day(a,'수업'));
 assert.equal((await handle(req('PUT','one',{account:'one',baseRevision:0,snapshot:initial}),env)).status,200);
 const stale=await handle(req('PUT','one',{account:'one',baseRevision:0,snapshot:EMPTY}),env);
 assert.equal(stale.status,409);assert.deepEqual((await stale.json()).snapshot,initial);
 assert.equal((await (await handle(req('GET','two'),env)).json()).snapshot,null);
 assert.equal((await handle(req('PUT','one',{account:'one',baseRevision:1,snapshot:EMPTY}),env)).status,200);
});
test('production verifier rejects absent token and configuration',async()=>{
 await assert.rejects(verifyAccess(new Request('https://example.com'),env));
 await assert.rejects(verifyAccess(new Request('https://example.com'),{}));
});
test('real RSA signature verification rejects forged, wrong audience and expired tokens',async()=>{
 const kp=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
 const jwk={...await crypto.subtle.exportKey('jwk',kp.publicKey),kid:'test-key'};
 const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
 const claims={iss:env.TEAM_DOMAIN,aud:[env.POLICY_AUD],exp:Math.floor(Date.now()/1000)+100,sub:'user-id',email:'test@example.com'};
 async function token(c){const text=enc({alg:'RS256',kid:'test-key'})+'.'+enc(c);const sig=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',kp.privateKey,new TextEncoder().encode(text));return text+'.'+Buffer.from(sig).toString('base64url')}
 const request=t=>new Request('https://example.com',{headers:{'cf-access-jwt-assertion':t}});
 const keys=async()=>[jwk],valid=await token(claims);
 assert.match((await verifyAccess(request(valid),env,keys)).owner,/^[a-f0-9]{64}$/);
 for(const c of [{...claims,aud:['wrong']},{...claims,exp:1},{...claims,email:'other@example.com'}])await assert.rejects(verifyAccess(request(await token(c)),env,keys));
 const forged=valid.split('.');forged[1]=enc({...claims,sub:'forged'});
 await assert.rejects(verifyAccess(request(forged.join('.')),env,keys));
});
test('public identity adapter isolates verified users and fails closed',async()=>{
 const {verifyPublicAccount}=await import('../server/public-identity.mjs');
 const config={SUPABASE_URL:'https://sample.supabase.co',SUPABASE_PUBLISHABLE_KEY:'test-public-key'};
 const req=new Request('https://planner.example/api/sync',{headers:{authorization:'Bearer fake.test.token'}});
 const fakeUser=id=>async(url,options)=>{assert.equal(url,'https://sample.supabase.co/auth/v1/user');assert.equal(options.headers.authorization,'Bearer fake.test.token');return Response.json({role:'authenticated',id})};
 const first=await verifyPublicAccount(req,config,fakeUser('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'));
 const second=await verifyPublicAccount(req,config,fakeUser('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'));
 assert.notEqual(first.owner,second.owner);
 await assert.rejects(verifyPublicAccount(req,config,async()=>new Response('',{status:401})));
 await assert.rejects(verifyPublicAccount(new Request('https://planner.example'),config,fakeUser('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')));
});
test('guest seed uses fictional data and does not touch production storage',async()=>{
 const {readFile}=await import('node:fs/promises');
 const {runInNewContext}=await import('node:vm');
 const src=await readFile(new URL('../demo/seed.js',import.meta.url),'utf8');
 const values=new Map([['planner_universal_v2','personal-existing']]);
 const localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
 runInNewContext(src,{localStorage});
 assert.equal(values.get('planner_universal_v2'),'personal-existing');
 const days=JSON.parse(values.get('planner_demo_planner_universal_v2'));
 assert.equal(days.length,8);assert.ok(days[3].items.some(x=>x.title==='경제학 강의'));
 assert.ok(days[3].studyPlan.some(x=>x.linkedGroupId));
 const saved=values.get('planner_demo_planner_universal_v2');
 runInNewContext(src,{localStorage});assert.equal(values.get('planner_demo_planner_universal_v2'),saved);
});
