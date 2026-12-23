import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {landing} from '../landing/render.mjs';
const scenes=['clock','bulk','meta','ai','linked','todo','template','repeat','calendar','category','alerts','insights','settings'];
test('all themes expose 13 independent actual planner demonstrations',()=>{
 for(const t of ['a','b','d']){const html=landing(t);for(const s of scenes)assert.ok(html.includes(`data-showcase="${s}"`));assert.equal((html.match(/data-showcase=/g)||[]).length,13);assert.match(html,/id="motionControlTop"/)}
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
