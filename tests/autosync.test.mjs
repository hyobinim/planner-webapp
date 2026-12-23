import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import * as model from '../sync/model.mjs';
const account='a'.repeat(64), prefix='dc_'+account+'_';
const d=(id,title)=>({id,label:id,items:[{id:'item-'+id,title,s:9,e:10,cat:'school'}],studyPlan:[],meal:'',note:'',outfit:'',special:false});
const day=d('2026-12-30','대학교 수업');
const storage=(seed={})=>{const map=new Map(Object.entries(seed));return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}};
test('automatic metadata preserves existing baseline and enables previously paused sync',()=>{
 const prev={enabled:false,account,revision:3,base:{schema:1,days:{[day.id]:day},settings:{}}};
 assert.deepEqual(model.automaticMeta(account,prev),{...prev,enabled:true});
 assert.deepEqual(model.automaticMeta(account,null).base,model.EMPTY);
 assert.throws(()=>model.automaticMeta('another',prev));
});
test('missing browser storage fails closed rather than deleting remote data',()=>{
 const base={schema:1,days:{[day.id]:day},settings:{}};
 assert.throws(()=>model.assertLocalContinuity(storage(),base));
 assert.doesNotThrow(()=>model.assertLocalContinuity(storage({[model.KEYS.days]:'[]'}),base));
});
const source=(await readFile(new URL('../sync/public-client.mjs',import.meta.url),'utf8')).replace(/^import[^\n]+\n/,'').replace("if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();","globalThis._start=start;globalThis._round=round;globalThis._idle=()=>{lastInput=Date.now()-5000};");
function device(local,cloud){
 let reload=0, confirms=0;
 const element=()=>({hidden:false,textContent:'',title:'',classList:{contains:()=>false},setAttribute(){},closest(){return null},replaceChildren(){},matches(){return false}});
 const elements=new Map();
 const doc={querySelector:()=>({content:account}),getElementById:id=>{if(!elements.has(id))elements.set(id,element());return elements.get(id)},visibilityState:'visible',activeElement:null,querySelectorAll:()=>[]};
 const ctx={...model,document:doc,window:{localStorage:local},navigator:{onLine:true},location:{reload(){reload++}},console,Date,JSON,Map,Set,clearTimeout(){},setTimeout(){return 1},confirm(){confirms++;throw Error('Unexpected confirmation')},fetch:async(path,opt)=>{
   if(path==='/api/sync'&&opt.method==='PUT'){
     const body=JSON.parse(opt.body);
     if(body.baseRevision!==cloud.revision)return Response.json({account,...cloud},{status:409});
     cloud.revision++;cloud.snapshot=structuredClone(body.snapshot);
   }
   return Response.json({account,revision:cloud.revision,snapshot:cloud.snapshot});
 }};
 vm.createContext(ctx);vm.runInContext(source,ctx);
 return {ctx,get reload(){return reload},get confirms(){return confirms}};
}
test('existing iPad data uploads automatically, fresh phone downloads without confirmation',async()=>{
 const cloud={revision:0,snapshot:null};
 const a=storage({[prefix+model.KEYS.days]:JSON.stringify([day])});
 const first=device(a,cloud);first.ctx._idle();await first.ctx._start();
 assert.equal(cloud.revision,1);assert.deepEqual(cloud.snapshot.days[day.id],day);
 assert.ok(a.getItem(prefix+'planner_sync_initial_backup_v1'));assert.equal(first.confirms,0);
 const b=storage();const second=device(b,cloud);second.ctx._idle();await second.ctx._start();
 assert.equal(second.reload,1);assert.deepEqual(JSON.parse(b.getItem(prefix+model.KEYS.days)),[day]);
 assert.equal(cloud.revision,1);assert.equal(second.confirms,0);
});
test('cloud with existing data is never overwritten by empty new device',async()=>{
 const cloud={revision:4,snapshot:{schema:1,days:{[day.id]:day},settings:{}}};
 const local=storage();const second=device(local,cloud);second.ctx._idle();await second.ctx._start();
 assert.equal(cloud.revision,4);assert.deepEqual(cloud.snapshot.days[day.id],day);
 assert.equal(second.reload,1);assert.ok(local.getItem(prefix+'planner_sync_checkpoint_v1'));
});
test('mount starts automatically and guest builds have no sync client',async()=>{
 assert.match(await readFile(new URL('../sync/public-client.mjs',import.meta.url),'utf8'),/renderControls\(\);start\(\);/);
 const build=await readFile(new URL('../scripts/build-public.mjs',import.meta.url),'utf8');
 assert.match(build,/Google로 로그인하면 일정이 자동 동기화됩니다/);
});
