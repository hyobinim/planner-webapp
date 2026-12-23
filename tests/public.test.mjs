import test from 'node:test';
import assert from 'node:assert/strict';
import {makePublicHandler} from '../server/public-worker.mjs';
const id='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
const base='https://sample.supabase.co',origin='https://daycirclet.example';
const env={SUPABASE_URL:base,SUPABASE_PUBLISHABLE_KEY:'test',ASSETS:{fetch:async()=>new Response('<meta content="DC_ACCOUNT_PLACEHOLDER">')}};
const empty={schema:1,days:{},settings:{}};
let rows=new Map();
const mock=async(url,opt)=>{
 const u=new URL(url);const token=opt.headers.authorization?.split(' ')[1];
 if(u.pathname==='/auth/v1/user'){
  if(!['a','b'].includes(token))return new Response('',{status:401});
  return Response.json({id:token==='a'?id:other,role:'authenticated',identities:[{provider:'google'}]});
 }
 if(u.pathname==='/auth/v1/token')return Response.json({access_token:'a',refresh_token:'r',expires_in:3600});
 const uid=token==='a'?id:other;
 if(opt.method==='GET')return Response.json(rows.has(uid)?[rows.get(uid)]:[]);
 const body=JSON.parse(opt.body);
 if(opt.method==='POST'){if(rows.has(uid))return Response.json([]);rows.set(uid,body);return Response.json([body])}
 if(u.searchParams.get('revision')!=='eq.'+rows.get(uid)?.revision)return Response.json([]);
 rows.set(uid,body);return Response.json([body]);
};
const handle=makePublicHandler(mock);
const req=(p,token,opts={})=>new Request(origin+p,{...opts,headers:{...(token?{cookie:'__Host-dc_access='+token}:{}),...opts.headers}});
test('guest route is accessible, protected app redirects, arbitrary raw asset paths blocked',async()=>{
 assert.equal((await handle(req('/demo/'),env)).status,200);
 assert.equal((await handle(req('/app/'),env)).status,303);
 assert.equal((await handle(req('/app%2Findex.html'),env)).status,404);
});
test('PKCE login enforces origin; callback creates HttpOnly cookies',async()=>{
 assert.equal((await handle(req('/api/auth/login',null,{method:'POST'}),env)).status,403);
 const r=await handle(req('/api/auth/login',null,{method:'POST',headers:{origin}}),env);
 assert.equal(r.status,303);assert.equal(new URL(r.headers.get('location')).searchParams.get('code_challenge_method'),'s256');
 assert.match(r.headers.get('set-cookie'),/HttpOnly/);
 const cb=await handle(req('/api/auth/callback?code=x',null,{headers:{cookie:'__Host-dc_pkce=example'}}),env);
 assert.equal(cb.headers.get('location'),'/app/');assert.match(cb.headers.get('set-cookie'),/__Host-dc_access=a/);
});
test('separate accounts, authenticated app namespace, revision conflict and wrong account rejected',async()=>{
 rows.clear();
 const a=await (await handle(req('/api/session','a'),env)).json(),b=await(await handle(req('/api/session','b'),env)).json();
 assert.notEqual(a.account,b.account);
 assert.match(await(await handle(req('/app/','a'),env)).text(),new RegExp(a.account));
 const put=(token,account,revision)=>handle(req('/api/sync',token,{method:'PUT',headers:{origin,'content-type':'application/json'},body:JSON.stringify({account,baseRevision:revision,snapshot:empty})}),env);
 assert.equal((await put('a',a.account,0)).status,200);
 assert.equal((await put('a',a.account,0)).status,409);
 assert.equal((await put('b',a.account,0)).status,403);
 assert.equal((await(await handle(req('/api/sync','b'),env)).json()).revision,0);
 assert.equal((await put('a',a.account,1)).status,200);
});
