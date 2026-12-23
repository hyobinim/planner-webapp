import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {legacyDate,migrateLegacyDays,patchPublicUi} from '../scripts/public-ui-fixes.mjs';
const stamp=new Date(2026,11,23,15).getTime();
const legacy={id:'auto-'+stamp,label:'12/30 수',items:[{id:'a',title:'핵심 일정',s:9,e:18}],meal:'학식',outfit:'코트',note:'자동 생성됨',special:true};
test('restore scheduler day into actual calendar date without overwriting existing items',()=>{
 const original=[{id:'2026-12-30',label:'12/30 수',items:[{id:'b',s:7,e:8}],studyPlan:[],meal:'아침',note:'기존'},legacy];
 const untouched=JSON.stringify(original);
 const result=migrateLegacyDays(original);
 assert.equal(result.changed,true);assert.equal(result.days.length,1);
 assert.equal(result.days[0].id,'2026-12-30');assert.equal(result.days[0].items.length,2);
 assert.equal(result.days[0].meal,'아침\n학식');assert.equal(result.days[0].outfit,'코트');
 assert.equal(JSON.stringify(original),untouched);
 assert.equal(migrateLegacyDays(result.days).changed,false);
});
test('unrecognized legacy label is preserved rather than lost',()=>{
 const other={...legacy,label:'새 날짜'};
 assert.equal(migrateLegacyDays([other]).changed,false);
 assert.equal(legacyDate(other,null),null);
});
test('scheduler removed, template and time fields retained, actual calendar target for overnight template',async()=>{
 const html=patchPublicUi(await readFile('index.html','utf8'));
 assert.doesNotMatch(html,/id="tab-auto"|data-tab="auto"|btnGenerateDay|renderRoutineUI/);
 assert.match(html,/event-time-grid/);assert.match(html,/id="evStart"/);assert.match(html,/id="evEnd"/);assert.match(html,/id="tab-study"/);
 const f=html.slice(html.indexOf('    function applyTemplateToDay('),html.indexOf('        function getCat('));
 const days=[{id:'2026-12-30',items:[]},{id:'2027-01-04',items:[]}];
 const ctx={days,activeDayIdx:0,CATEGORIES:{sleep:{}},addDaysIso:(id,n)=>n?'2026-12-31':id,ensureDayByIso:iso=>{if(!days.some(d=>d.id===iso)){days.push({id:iso,items:[]});days.sort((a,b)=>a.id.localeCompare(b.id))}return days.findIndex(d=>d.id===iso)},saveState:()=>{},renderAll:()=>{}};
 vm.createContext(ctx);vm.runInContext(f,ctx);
 assert.equal(ctx.applyTemplateToDay({blocks:[{s:22,e:24,cat:'sleep',title:'잠'},{s:0,e:7,cat:'sleep',title:'잠',dayOffset:1}]},0),2);
 assert.equal(days[0].items.length,1);assert.equal(days[1].id,'2026-12-31');assert.equal(days[1].items.length,1);assert.equal(days[2].items.length,0);
});

test('public meal row only appears for actual menu data; neutral examples and editor retained',async()=>{
 const source=await readFile('index.html','utf8');
 const html=patchPublicUi(source);
 assert.match(html,/id="evTitle"[^>]+placeholder="예: 수업, 이동/);
 assert.match(html,/id="evShortTitle"[^>]+placeholder="예: 수업 \(도넛 위에 표시될 문구\)/);
 assert.match(html,/<b>착장:<\/b> <b>메모:<\/b>도 언제든 입력 가능해요/);
 assert.match(html,/id="mealRow" class="hidden /);
 assert.match(html,/id="openMetaEditBtn"/);
 assert.match(html,/id="metaMeal"/);
 const elements=new Map();
 const getElementById=id=>{
  if(!elements.has(id)){
   const set=new Set();
   elements.set(id,{textContent:'',innerHTML:'',classList:{toggle:(cl,on)=>on?set.add(cl):set.delete(cl),add:cl=>set.add(cl),remove:cl=>set.delete(cl),contains:cl=>set.has(cl)}});
  }
  return elements.get(id);
 };
 const day={label:'12/23 수',meal:'',note:'',special:false,outfit:'',items:[]};
 const context={days:[day],activeDayIdx:0,document:{getElementById}};
 vm.createContext(context);vm.runInContext(html.slice(html.indexOf('    function mealLines('),html.indexOf('    function polarToXY(')),context);
 for(const [meal,hidden] of [['',true],['   ',true],['식단:\n아침:',true],['아침: 토스트',false],['학식\n파스타',false],['',true]]){
  day.meal=meal;context.renderMeta();
  assert.equal(getElementById('mealRow').classList.contains('hidden'),hidden);
  assert.equal(day.meal,meal);
 }
});
