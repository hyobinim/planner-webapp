import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {makePublicHandler} from '../server/public-worker.mjs';
import {landing} from '../landing/render.mjs';
const base='https://sample.supabase.co', origin='https://daycirclet.example';
let calls=[];
const handler=makePublicHandler(async (url,opts)=>{
 calls.push(url);
 if(opts.headers.authorization==='Bearer valid')return Response.json({id:'11111111-1111-4111-8111-111111111111',role:'authenticated',identities:[{provider:'google'}]});
 return new Response('',{status:401});
});
const env={SUPABASE_URL:base,SUPABASE_PUBLISHABLE_KEY:'test',ASSETS:{fetch:async req=>new Response(await readFile('dist-public'+new URL(req.url).pathname+'index.html','utf8'))}};
for(const theme of ['a','b','d']){
 test('landing '+theme+' contains feature previews and both guest routes',()=>{
 const html=landing(theme);
 assert.match(html,new RegExp('theme-'+theme));assert.equal(html.split('<!--DC_CTA-->').length,2);
 assert.match(html,/href="\/demo\//);assert.match(html,/href="\/blank\//);
 assert.match(html,/data-motion/);assert.match(html,/slide-track/);
 });
}
test('only one login-aware CTA on all marketing pages; no planner data read',async()=>{
 for(const route of ['/','/a/','/b/','/d/']){
  calls=[];
  const guest=await handler(new Request(origin+route),env);
  const guestHtml=await guest.text();assert.equal(guest.status,200);assert.equal(calls.length,0);
  assert.equal((guestHtml.match(/Google로 시작하기/g)||[]).length,1);assert.doesNotMatch(guestHtml,/내 플래너 열기/);
  const auth=await handler(new Request(origin+route,{headers:{cookie:'__Host-dc_access=valid'}}),env);
  const authHtml=await auth.text();assert.equal(auth.status,200);assert.equal(calls.length,1);
  assert.match(calls[0],/auth\/v1\/user/);assert.equal((authHtml.match(/내 플래너 열기/g)||[]).length,1);assert.doesNotMatch(authHtml,/Google로 시작하기/);
  assert.equal(auth.headers.get('cache-control'),'no-store');
 }
});

test('landing icon is the exact original planner icon and sync check label has separate alignment elements',async()=>{
 const original=await readFile('index.html','utf8');
 const png=await readFile('dist-public/landing/icon.png');
 assert.deepEqual(png,Buffer.from(original.match(/const PLANNER_NOTIFICATION_ICON = "data:image\/png;base64,([^"]+)"/)[1],'base64'));
 for(const theme of ['a','b','d']){
   const html=landing(theme);
   assert.match(html,/class="mark" src="\/landing\/icon.png"/);
   assert.doesNotMatch(html,/class="app-icon">24/);
   assert.match(html,/class="sync-check-icon"[^>]*>✔️<\/span><span class="sync-check-label">같은 계정 · 일정 동기화/);
 }
});

test('all three concepts include the reference-style device scene and detailed feature demonstrations',()=>{
 for(const theme of ['a','b','d']){
  const html=landing(theme);
  for(const fragment of ['primary-device','product-screen','hero-scene','real-details','actual-preview','responsive-actual','data-motion-focus','id="sync-feature"','href="#sync-feature"','착장','식단','메모','5분 단위','앱 종료 후 푸시 알림은 아직 제공하지 않아요']){
   assert.ok(html.includes(fragment),theme+' is missing '+fragment);
  }
 }
});

test('installation manifest uses the existing icon and brand name, and launches the signed-in planner',async()=>{
 const manifest=JSON.parse(await readFile('dist-public/manifest.webmanifest','utf8'));
 assert.equal(manifest.name,'daycirclet');assert.equal(manifest.short_name,'daycirclet');
 assert.equal(manifest.display,'standalone');assert.equal(manifest.start_url,'/?launch=app');
 for(const icon of manifest.icons){const data=await readFile('dist-public'+icon.src);assert.equal(data.readUInt32BE(16),Number(icon.sizes.split('x')[0]));}
 const html=await readFile('dist-public/app/index.html','utf8');
 assert.match(html,/rel="manifest"/);assert.match(html,/<title>daycirclet<\/title>/);
 assert.match(html,/alert-app-name">daycirclet/);
 const signed=await handler(new Request(origin+manifest.start_url,{headers:{cookie:'__Host-dc_access=valid'}}),env);
 assert.equal(signed.status,303);assert.equal(signed.headers.get('location'),'/app/');
 const guest=await handler(new Request(origin+manifest.start_url),env);
 assert.equal(guest.status,200);assert.match(await guest.text(),/Google로 시작하기/);
});
