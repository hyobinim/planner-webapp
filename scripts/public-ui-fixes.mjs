// Build-time changes to the public development app. The source archive stays intact.
export function legacyDate(day,previous){
  const id=String(day?.id||'');
  const auto=id.match(/^auto-(\d{13})$/);
  const label=String(day?.label||'').trim();
  if(!auto){
    if(/^day-\d+-\d+$/.test(id)&&label==='다음날'&&/^\d{4}-\d{2}-\d{2}$/.test(previous||'')){
      const d=new Date(previous+'T12:00:00');d.setDate(d.getDate()+1);
      return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
    }
    return null;
  }
  const m=label.match(/^(?:(\d{4})[-/.년]\s*)?(\d{1,2})[-/.월]\s*(\d{1,2})(?:일)?\s*\(?([일월화수목금토])?(?:요일)?\)?$/);
  if(!m)return null;
  const created=new Date(Number(auto[1]));
  if(!Number.isFinite(created.getTime()))return null;
  const year=created.getFullYear();
  const candidates=(m[1]?[Number(m[1])]:[year-1,year,year+1]).map(y=>new Date(y,Number(m[2])-1,Number(m[3]),12)).filter(d=>d.getMonth()===Number(m[2])-1&&d.getDate()===Number(m[3])&&(!m[4]||'일월화수목금토'[d.getDay()]===m[4]));
  candidates.sort((a,b)=>Math.abs(a-created)-Math.abs(b-created));
  if(!candidates.length)return null;
  const d=candidates[0];
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
export function migrateLegacyDays(input){
  if(!Array.isArray(input))return {days:input,changed:false};
  const isIso=d=>/^\d{4}-\d{2}-\d{2}$/.test(String(d?.id||''));
  const out=input.filter(isIso).map(d=>JSON.parse(JSON.stringify(d)));
  const unknown=[];
  let previous=null,changed=false;
  const combine=(a,b)=>[String(a||'').trim(),String(b||'').trim()].filter(Boolean).filter((v,i,all)=>all.indexOf(v)===i).join('\n');
  const joinItems=(a,b)=>{
    const arr=[...(a||[])];
    for(const item of b||[]){
      if(arr.some(x=>JSON.stringify(x)===JSON.stringify(item)))continue;
      const next={...item};
      if(arr.some(x=>x.id===next.id))next.id=String(next.id||'legacy')+'-restored-'+arr.length;
      arr.push(next);
    }
    return arr;
  };
  for(const d of input){
    if(isIso(d)){previous=d.id;continue;}
    const iso=legacyDate(d,previous);
    if(!iso){unknown.push(d);continue;}
    changed=true;previous=iso;
    const target=out.find(x=>x.id===iso);
    if(!target){
      const dt=new Date(iso+'T12:00:00');
      out.push({...d,id:iso,label:(dt.getMonth()+1)+'/'+dt.getDate()+' '+'일월화수목금토'[dt.getDay()],studyPlan:d.studyPlan||[]});
    }else{
      target.items=joinItems(target.items,d.items).sort((a,b)=>a.s-b.s);
      target.studyPlan=joinItems(target.studyPlan,d.studyPlan);
      for(const k of ['meal','note','outfit'])target[k]=combine(target[k],d[k]);
      target.special=Boolean(target.special||d.special);
    }
  }
  return {days:changed?[...out.sort((a,b)=>a.id.localeCompare(b.id)),...unknown]:input,changed};
}
export function patchPublicUi(source){
  let html=source;
  const replace=(before,after)=>{if(!(before instanceof RegExp?before.test(html):html.includes(before)))throw Error('UI patch target missing: '+String(before).slice(0,80));html=html.replace(before,after)};
  const cut=(start,end)=>{const a=html.indexOf(start),b=html.indexOf(end,a);if(a<0||b<0)throw Error('UI section missing: '+start);html=html.slice(0,a)+html.slice(b)};
  // Remove the scheduler's tab, panel, and event bindings, but retain legacy routine backup data.
  replace(/<button data-tab="auto"[^>]*>\s*자동 스케줄러\s*<\/button>\s*/, '');
  cut('    <!-- TAB 2: AUTO SCHEDULER -->','    <!-- TAB: DEEP STUDY SPLITTER -->');
  cut('    function populateRoutineCatSelects() {','    function switchTab(name) {');
  replace("      document.getElementById('tab-auto').classList.toggle('hidden', name !== 'auto');\n",'');
  replace("      if (name === 'auto') { populateRoutineCatSelects(); renderRoutineUI(); }\n",'');
  replace('              renderRoutineUI();\n','');
  cut('      // Auto scheduler & routine preset manager','      // Live hand updater every minute');
  replace('24시 원형 시간표 · 루틴 자동 설계','24시 원형 시간표');
  replace('24시 시간표나 자동 스케줄러로 일정을 채우면','24시 시간표에 일정을 채우면');
  replace('<b>+ 일정</b>의 여러 줄 붙여넣기나 <b>자동 스케줄러</b> 탭을 쓰면','<b>+ 일정</b>의 여러 줄 붙여넣기나 일정 템플릿을 쓰면');
  // Neutral examples and an opt-in meal row. Keep the shared daily metadata editor available.
  replace('예: 셀프네일, 방정리, 또는 템플릿 키워드','예: 수업, 이동, 또는 템플릿 키워드');
  replace('예: 네일 (도넛 바깥에 짧게 보일 이름)','예: 수업 (도넛 바깥에 짧게 보일 이름)');
  replace('<b>착장:</b> / <b>메모:</b>도 함께 입력 가능해요.','<b>착장:</b> <b>메모:</b>도 언제든 입력 가능해요.');
  replace('id="mealRow" class="rounded-xl','id="mealRow" class="hidden rounded-xl');
  replace('#mealRow{background:', '#mealRow.hidden{display:none!important}#mealRow{background:');
  replace(`      const mealRows=mealLines(day.meal);
      document.getElementById('mealText').textContent=mealRows.join('\\n');
      document.getElementById('mealText').classList.toggle('hidden',!mealRows.length);
      document.getElementById('editMealBtn').textContent=mealRows.length?'수정':'+ 추가';`,`      const mealRows=mealLines(day.meal).filter(row=>!/^(?:아침|점심|저녁|간식)\\s*[:：]\\s*$/.test(row));
      document.getElementById('mealRow').classList.toggle('hidden', !mealRows.length);
      document.getElementById('mealText').textContent=mealRows.join('\\n');
      document.getElementById('mealText').classList.toggle('hidden',!mealRows.length);
      document.getElementById('editMealBtn').textContent='수정';`);
  // Fix iOS time inputs' intrinsic width without changing their native picker.
  replace(/<div class="grid grid-cols-2 gap-3">(\s*<div>\s*<label class="block text-xs font-semibold text-\[#6B7280\] mb-1">시작 시각<\/label>)/, '<div class="grid grid-cols-2 gap-3 event-time-grid">$1');
  replace('</head>', '<style>.event-time-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);width:100%;min-width:0}.event-time-grid>div{min-width:0;max-width:100%}#eventModal input[type="time"]{display:block;box-sizing:border-box;min-width:0;min-inline-size:0;width:100%;max-width:100%;max-inline-size:100%;-webkit-appearance:none;appearance:none;min-height:42px}#eventModal input[type="time"]::-webkit-date-and-time-value{min-width:0;min-inline-size:0;text-align:center}#eventModal input[type="time"]::-webkit-datetime-edit{min-width:0;padding:0}#eventModal>div{min-width:0}</style></head>');
  // Templates target calendar IDs, not adjacent array positions.
  replace(`      const stamp = Date.now();
      let added = 0;
      (tpl.blocks || []).forEach((b, i) => {
        const targetIdx = dayIdx + (b.dayOffset ? 1 : 0);
        let tDay = days[targetIdx];
        if (!tDay) {
          tDay = { id: \`day-\${stamp}-\${targetIdx}\`, label: \`다음날\`, meal: '', note: '', special: false, outfit: '', items: [], studyPlan: [] };
          days.push(tDay);
        }`,`      const stamp = Date.now();
      const baseIso = days[dayIdx]?.id;
      if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(baseIso || '')) return 0;
      let added = 0;
      (tpl.blocks || []).forEach((b, i) => {
        const targetIso = addDaysIso(baseIso, b.dayOffset ? 1 : 0);
        const tDay = days[ensureDayByIso(targetIso)];`);
  replace(`        added++;
      });
      saveState();
      renderAll();
      return added;`,`        added++;
      });
      activeDayIdx = days.findIndex(d => d.id === baseIso);
      saveState();
      renderAll();
      return added;`);
  // One-time repair, including an untouched local backup before the date conversion.
  replace('    function loadState() {', `    ${legacyDate.toString()}\n    ${migrateLegacyDays.toString()}
    function repairLegacyDays(value) {
      const result = migrateLegacyDays(value);
      if (result.changed) {
        try {
          const backupKey = 'planner_legacy_date_backup_v1';
          if (!localStorage.getItem(backupKey)) localStorage.setItem(backupKey, JSON.stringify(value));
          localStorage.setItem(STORAGE_KEY, JSON.stringify(result.days));
        } catch(e) { return value; }
      }
      return result.days;
    }

    function loadState() {`);
  replace('      days = loadState();','      days = repairLegacyDays(loadState());');
  replace('          activeDayIdx = 0;\n          selectedItemId = null;\n          saveState();','          days = repairLegacyDays(days);\n          activeDayIdx = 0;\n          selectedItemId = null;\n          saveState();');
  return html;
}
