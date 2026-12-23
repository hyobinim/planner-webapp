(()=>{
 const scene=new URLSearchParams(location.search).get('scene');const $=s=>document.querySelector(s);let token=0,started=false;
 const report=(state,label='')=>parent.postMessage({type:'dc-showcase',scene,state,label},location.origin);
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 const focus=s=>{const el=$(s);if(!el)return null;const r=el.getBoundingClientRect();if(r.top<70||r.bottom>innerHeight-68)window.scrollTo({top:Math.max(0,scrollY+r.top-100),behavior:'smooth'});return el;};
 const mark=el=>{if(!el)return;el.animate?.([{outline:'3px solid #a69aff',outlineOffset:'3px'},{outline:'0px solid #a69a00',outlineOffset:'8px'}],{duration:1100});};
 const click=s=>{const el=focus(s);if(!el)throw Error('조작 대상 없음');mark(el);el.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,view:window}));};
 const set=(s,v)=>{const el=focus(s);if(!el)throw Error('입력란 없음');el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));mark(el)};
 const scroll=s=>{const el=focus(s);if(el)mark(el)};
 const studyArc='#clockSvg .clock-arc[data-id$="-9"]';
 const scenarios={
 clock:[['24시간 도넛 확인',()=>scroll('#clockSvg')],['다음 날짜의 도넛이 차오릅니다',()=>click('#nextDayBtn')],['수학 공부 선택',()=>click(studyArc)],['오늘의 시간표로 돌아오기',()=>click('#prevDayBtn')]],
 bulk:[['여러 줄 입력 열기',()=>click('#btnAddEvent')],['메모 방식 일정 붙여넣기',()=>click('#evTabBulk')],['시간·카테고리 자동 인식',()=>set('#evBulkInput','9-10 이동\n10-12 경제학 강의\n12-1 점심')],['일정 미리보기',()=>scroll('#evBulkPreview')]],
 meta:[['착장·식단·메모 열기',()=>click('#openMetaEditBtn')],['식단과 착장 기록',()=>{set('#metaMeal','아침: 토스트\n점심: 학식\n저녁: 파스타');set('#metaOutfit','니트 · 청바지 · 운동화');set('#metaNote','발표 자료 준비')}],['홈에 저장',()=>click('#metaSave')],['날짜별 생활 정보',()=>scroll('#dayMetaCard')]],
 ai:[['계획 붙여넣기 열기',()=>click('[data-tab="study"]')],['외부 AI 답변 입력',()=>set('#aiPlanInput','40분 [수학] 개념 정리\n40분 [수학] 연습문제\n40분 [수학] 오답 복습')],['시간과 과제 분석',()=>click('#btnAiPlanParse')],['실제 분석 결과',()=>scroll('#aiPlanPreviewWrap')]],
 linked:[['수학 공부 선택',()=>click(studyArc)],['선택 일정의 분배기',()=>click('[data-tab="study"]')],['새 세부 과제 추가',()=>{set('#linkedPlanNew','개념 확인');set('#linkedPlanNewEst','10분');click('#linkedPlanAdd')}],['중앙 체크리스트 표시 변경',()=>click('#linkedCenterChecklist')],['저장',()=>click('#linkedPlanSave')]],
 todo:[['리스트와 오늘의 할 일',()=>click('[data-bnav="list"]')],['할 일 입력',()=>set('#spAddText','수업 자료 복습 (30분)')],['Enter로 바로 추가',()=>$('#spAddText').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))],['완료 상태 변경',()=>click('#studyPlanList .sp-check')],['미루기',()=>click('#studyPlanList .sp-defer')]],
 template:[['일정 추가',()=>click('#btnAddEvent')],['저장된 템플릿',()=>click('#evTabTpl')],['대학 수업 루틴 적용',()=>click('.tpl-apply')],['도넛에 반영',()=>scroll('#clockSvg')]],
 repeat:[['일정 입력',()=>click('#btnAddEvent')],['경제학 수업 입력',()=>set('#evTitle','경제학 수업')],['사용자 지정 반복',()=>set('#evRecur','custom')],['요일과 주기 선택',()=>scroll('#evRecurCustomBox')]],
 calendar:[['달력 보기',()=>click('[data-bnav="calendar"]')],['다른 날짜 선택',()=>{const buttons=[...document.querySelectorAll('#calendarGrid [data-cal-iso]')];const later=new Date();later.setDate(later.getDate()+1);const iso=[later.getFullYear(),String(later.getMonth()+1).padStart(2,'0'),String(later.getDate()).padStart(2,'0')].join('-');const el=buttons.find(b=>b.dataset.calIso===iso)||buttons.at(-1);if(el)el.click()}],['리스트 보기',()=>click('[data-bnav="list"]')],['홈 도넛으로 이동',()=>click('[data-bnav="clock"]')]],
 category:[['카테고리 열기',()=>click('#btnCategories')],['현재 분류와 색상 확인',()=>scroll('#catManageList')]],
 alerts:[['알림 설정 열기',()=>click('#btnBriefing')],['하루 전체 브리핑',()=>{click('#btnTestBriefing');scroll('#notifSample')}],['사전 알림 10분 전',()=>set('#prefAdvance','10')],['일정별 알림 미리보기',()=>{click('#btnTestAlert');scroll('#notifSample')}]],
 insights:[['내 루틴 분석 열기',()=>click('[data-tab="insights"]')],['분석 도넛 차트',()=>scroll('#categoryChartWrap')],['기록 기반 분석',()=>scroll('#insDynamicInsights')]],
 settings:[['설정 열기',()=>click('#btnBriefing')],['애니메이션 ON/OFF',()=>scroll('#motionToggle')],['JSON 백업과 복원',()=>scroll('#btnBackupDownload')]]
 };
 async function run(){if(started)return;started=true;const n=++token;const steps=scenarios[scene];if(!steps)return;report('playing','시연 시작');await wait(450);for(const [label,action] of steps){if(n!==token)return;report('playing',label);try{action()}catch{report('stopped','자동 시연이 중단됐어요. 직접 체험할 수 있습니다.');return}await wait(1800)}if(n===token)report('done','시연 완료 · 직접 조작하거나 다시 재생');}
 window.addEventListener('message',e=>{if(e.origin!==location.origin||e.source!==parent||e.data?.type!=='dc-showcase-control')return;if(e.data.action==='play')run();else if(e.data.action==='pause'){token++;report('paused','일시정지 · 직접 조작 가능')}});
 document.addEventListener('pointerdown',()=>{if(started){token++;report('paused','직접 체험 중')}},{capture:true});
 let readyAttempts=0;function ready(){if(document.body.hasAttribute('data-planner-ready'))report('ready','재생 준비 완료');else if(++readyAttempts<100)setTimeout(ready,150);else report('stopped','불러오기 실패 · 다시 재생하거나 전체 앱 체험을 이용하세요.')}ready();
})();
