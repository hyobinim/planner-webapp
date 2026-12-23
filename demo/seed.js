(() => {
  const key='planner_demo_planner_universal_v2';
  try{
    if(localStorage.getItem(key)!==null)return;
    const iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
    const label=d=>d.toLocaleDateString('ko-KR',{month:'long',day:'numeric',weekday:'short'});
    const rows=[
      [0,7.5,'sleep','수면',true],[7.5,8.5,'prep','아침 준비',true],[8.5,9.5,'move','등교',true],
      [9.5,11,'school','경제학 강의',true],[11,12,'school','영어 수업',true],[12,13,'sleep','점심',true],
      [13,15,'study','도서관 과제',false],[15,16,'move','귀가',false],[16,17,'workout','운동',false],
      [17,19,'study','수학 공부',false],[19,20,'sleep','저녁',false],[20,21,'study','영어 복습',false],
      [21,23,'culture','휴식',false],[23,24,'prep','취침 준비',false]
    ];
    const tasks=[
      {text:'강의 자료 정리',cat:'공부',est:'30분',status:'done'},
      {text:'경제학 연습문제',cat:'과제',est:'60분',status:'doing'},
      {text:'영어 단어 복습',cat:'어학',est:'20분',status:'todo',deferred:true},
      {text:'오답 정리',cat:'공부',est:'40분',status:'done',linkedGroupId:'demo-group'},
      {text:'개념 복습',cat:'공부',est:'80분',status:'todo',linkedGroupId:'demo-group'}
    ];
    const days=Array.from({length:8},(_,i)=>{
      const d=new Date();d.setDate(d.getDate()+i-3);
      const items=rows.map(([s,e,cat,title,done],j)=>({id:'demo-'+i+'-'+j,s,e,cat,title,done: i<3?true:i===3?done:false,...(j===9?{groupId:'demo-group',shortTitle:'수학',showCenterChecklist:true}: {})}));
      return {id:iso(d),label:label(d),meal:i%2?'아침: 토스트\n점심: 비빔밥\n저녁: 파스타':'샌드위치\n김밥\n과일',note:'대학 생활 예시 · 가상 데이터',special:false,outfit:'셔츠 · 청바지 · 운동화',items,studyPlan:tasks.map((t,j)=>({id:'demo-task-'+i+'-'+j,deferred:false,...t}))};
    });
    localStorage.setItem(key,JSON.stringify(days));
    localStorage.setItem('planner_demo_planner_universal_presets_v1',JSON.stringify([{id:'demo-class',keyword:'등교',name:'대학 수업 루틴',blocks:[{dayOffset:0,s:8.5,e:9.5,cat:'move',title:'등교'},{dayOffset:0,s:9.5,e:12,cat:'school',title:'수업'},{dayOffset:0,s:12,e:13,cat:'sleep',title:'점심'},{dayOffset:0,s:13,e:15,cat:'study',title:'도서관 과제'}]}]));
  }catch{}
})();
