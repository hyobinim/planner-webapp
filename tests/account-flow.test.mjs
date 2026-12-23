import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {makePublicHandler} from '../server/public-worker.mjs';
const origin='https://daycirclet.example';
const env={SUPABASE_URL:'https://sample.supabase.co',SUPABASE_PUBLISHABLE_KEY:'test',ASSETS:{fetch:async()=>new Response('<meta name="dc-account" content="DC_ACCOUNT_PLACEHOLDER"><!--DC_CTA-->')}};
let calls=[];
const handle=makePublicHandler(async(u,o)=>{
 const url=new URL(u);calls.push([url.pathname,url.search,o.method]);
 if(url.pathname==='/auth/v1/user'){
  const token=o.headers.authorization?.split(' ')[1];
  if(!['a','b'].includes(token))return new Response('',{status:401});
  return Response.json({role:'authenticated',identities:[{provider:'google'}],id:token==='a'?'11111111-1111-4111-8111-111111111111':'22222222-2222-4222-8222-222222222222'});
 }
 if(url.pathname==='/auth/v1/token')return Response.json({access_token:'b',refresh_token:'rb',expires_in:3600});
 if(url.pathname==='/auth/v1/logout')return new Response(null,{status:204});
 throw Error('Unexpected database access');
});
const request=(p,headers={},method='GET')=>new Request(origin+p,{method,headers});
test('HTML same-origin referrer policy enables native auth forms without weakening Origin checks',async()=>{
 for(const path of ['/','/a/','/app/']){
  const r=await handle(request(path,{cookie:'__Host-dc_access=a'}),env);
  assert.equal(r.status,200);assert.equal(r.headers.get('referrer-policy'),'same-origin');
 }
 for(const path of ['/api/auth/login','/api/auth/logout']){
  for(const originHeader of ['null','https://other.example']){
   assert.equal((await handle(request(path,{origin:originHeader},'POST'),env)).status,403);
  }
 }
});
test('logout revokes only session, expires cookies, redirects; no planner access',async()=>{
 calls=[];
 const r=await handle(request('/api/auth/logout',{origin,cookie:'__Host-dc_access=a; __Host-dc_refresh=ra'},'POST'),env);
 assert.equal(r.status,303);assert.equal(r.headers.get('location'),'/');
 assert.match(r.headers.get('set-cookie'),/__Host-dc_access=;[^,]*Max-Age=0/);
 assert.match(r.headers.get('set-cookie'),/__Host-dc_refresh=;[^,]*Max-Age=0/);
 assert.deepEqual(calls.map(x=>x[0]),['/auth/v1/user','/auth/v1/logout']);
 assert.equal(calls[1][1],'?scope=local');
});
test('switch prompts for Google account, canceled switch does not clear old session, successful switch isolates namespace',async()=>{
 const accountA=(await (await handle(request('/api/session',{cookie:'__Host-dc_access=a'}),env)).json()).account;
 const login=await handle(request('/api/auth/login',{origin,cookie:'__Host-dc_access=a'},'POST'),env);
 assert.equal(login.status,303);assert.equal(new URL(login.headers.get('location')).searchParams.get('prompt'),'select_account');
 assert.doesNotMatch(login.headers.get('set-cookie'),/__Host-dc_access=/);
 const cancel=await handle(request('/api/auth/callback?error=access_denied',{cookie:'__Host-dc_access=a; __Host-dc_pkce=verifier'}),env);
 assert.doesNotMatch(cancel.headers.get('set-cookie'),/__Host-dc_access=/);
 const success=await handle(request('/api/auth/callback?code=other',{cookie:'__Host-dc_access=a; __Host-dc_pkce=verifier'}),env);
 assert.equal(success.headers.get('location'),'/app/');assert.match(success.headers.get('set-cookie'),/__Host-dc_access=b/);
 const accountB=(await (await handle(request('/api/session',{cookie:'__Host-dc_access=b'}),env)).json()).account;
 assert.notEqual(accountA,accountB);
});
test('account switch is a small secondary action and only rendered to signed in visitors',async()=>{
 const guest=await(await handle(request('/'),env)).text();
 const signedIn=await(await handle(request('/',{cookie:'__Host-dc_access=a'}),env)).text();
 assert.doesNotMatch(guest,/새 계정/);assert.match(signedIn,/새 계정 만들기/);
 assert.match(signedIn,/내 플래너 열기/);
 const client=await readFile('sync/public-client.mjs','utf8');
 assert.match(client,/accountAction\('\/api\/auth\/logout'/);assert.match(client,/accountAction\('\/api\/auth\/login'/);
 assert.match(client,/while\(busy&&Date.now\(\)<deadline\)/);
});
