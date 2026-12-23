import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {landing} from '../landing/render.mjs';
const scenes=['clock','bulk','meta','ai','linked','center','deletion','scheduleDelete','todo','template','repeat','calendar','category','alerts','insights','settings'];
test('all themes expose 16 independent actual planner demonstrations',()=>{
 for(const t of ['a','b','d']){const html=landing(t);for(const s of scenes)assert.ok(html.includes(`data-showcase="${s}"`));assert.equal((html.match(/data-showcase=/g)||[]).length,16);assert.match(html,/id="motionControlTop"/);assert.equal((html.match(/<video /g)||[]).length,16);assert.doesNotMatch(html,/<iframe/)}
});
test('showcase storage has no persistent side effects, no native notifications',async()=>{
 const backing=new Map([['private','keep']]);const window={localStorage:{setItem:(k,v)=>backing.set(k,v)},sessionStorage:{},Notification:class{}};runInNewContext(await readFile('landing/showcase-storage.js','utf8'),{window});window.localStorage.setItem('example','1');assert.equal(window.localStorage.getItem('example'),'1');assert.equal(backing.size,1);assert.equal(backing.get('private'),'keep');assert.equal(await window.Notification.requestPermission(),'denied');
});
test('generated showcase uses actual scoped planner plus memory-only seed and no sync client',async()=>{
 const html=await readFile('dist-public/showcase/index.html','utf8');assert.match(html,/planner_showcase_planner_universal_v2/);assert.match(html,/showcase-runner\.js/);assert.match(html,/No persistent storage reads or writes/);assert.doesNotMatch(html,/public-client\.mjs|DC_ACCOUNT_PLACEHOLDER/);for(const id of ['evBulkInput','aiPlanInput','clockSvg','studyPlanList','btnTestBriefing','categoryChart'])assert.ok(html.includes(`id="${id}"`));
});

test('Midnight presentation uses orbital imagery only, with no city asset references',async()=>{
 for (const p of ['landing/theme.css','scripts/build-public.mjs','server/public-worker.mjs']) assert.doesNotMatch(await readFile(p,'utf8'),/neon-city/);
 assert.match(await readFile('landing/theme.css','utf8'),/orbitalWave/);
});

test('all recordings and their fallback posters are present', async()=>{
 for(const id of scenes){
  const video=await readFile('dist-public/landing/films/'+id+'.mp4');
  const poster=await readFile('dist-public/landing/films/'+id+'.webp');
  assert.equal(video.toString('ascii',4,8),'ftyp');
  assert.equal(poster.toString('ascii',8,12),'WEBP');
  assert.ok(video.length>20000);
 }
});
test('fairytale atmosphere is exclusive to A and B; actual screenshots are shared',async()=>{
 for(const t of ['a','b']){const html=landing(t);assert.match(html,/class="fairy-world fairy-hero"/);assert.equal((html.match(/class="fairy-world fairy-chapter"/g)||[]).length,16);assert.match(html,/product-analysis\.webp/);}
 assert.doesNotMatch(landing('d'),/fairy-world/);assert.match(landing('d'),/product-analysis\.webp/);
 for(const name of ['tablet','phone','analysis','desktop'])assert.equal((await readFile('dist-public/landing/product-'+name+'.webp')).toString('ascii',8,12),'WEBP');
});
