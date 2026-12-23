/* Inline, muted recordings of real app actions; no nested webview, focus stealing or iframe scrolling. */
(()=>{
 const panels=[...document.querySelectorAll('[data-showcase]')],states=new WeakMap();let off=document.body.classList.contains('no-motion'),scheduled=false;
 for(const p of panels){const v=p.querySelector('video');v.muted=true;v.defaultMuted=true;v.playsInline=true;states.set(p,{v,seen:false,manual:false,blocked:false,engaged:false});}
 const say=(p,label)=>p.querySelector('[data-status]').textContent=label;
 function visibility(p){const {v}=states.get(p),r=v.getBoundingClientRect(),nav=document.querySelector('.nav').getBoundingClientRect().bottom,h=window.visualViewport?.height||innerHeight;return Math.max(0,Math.min(h,r.bottom)-Math.max(nav,r.top))/Math.max(1,Math.min(r.height,h-nav))}
 function prepare(p){const {v}=states.get(p);if(!v.getAttribute('src')){v.src=v.dataset.src;v.load()}}
 function play(p,manual=false){const s=states.get(p),v=s.v;if(!manual&&(off||s.manual||s.blocked||s.engaged))return;prepare(p);s.engaged=true;v.muted=true;v.play().then(()=>{s.blocked=false;say(p,'자동 시연 중');p.classList.add('film-playing')}).catch(()=>{s.engaged=false;s.blocked=true;say(p,'화면을 눌러 재생');p.classList.remove('film-playing')})}
 function scan(){scheduled=false;const candidates=panels.map(p=>[p,visibility(p)]).sort((a,b)=>b[1]-a[1]);const chosen=candidates[0]?.[1]>=.55?candidates[0][0]:null;for(const [p,f] of candidates){const s=states.get(p),v=s.v;if(p===chosen&&!off&&!s.manual){if(!s.seen){s.seen=true;s.engaged=false;s.blocked=false;if(v.ended)v.currentTime=0;}play(p)}else if(f<.22){if(s.seen){s.seen=false;s.manual=false;s.engaged=false;s.blocked=false;}if(!v.paused)v.pause()}else if(p!==chosen&&!v.paused){v.pause();s.engaged=false}}}
 const schedule=()=>{if(!scheduled){scheduled=true;requestAnimationFrame(scan)}};
 for(const p of panels){const s=states.get(p),v=s.v;
 p.querySelector('[data-play]').addEventListener('click',()=>{s.manual=false;s.blocked=false;s.engaged=false;prepare(p);v.currentTime=0;play(p,true)});
 p.querySelector('[data-pause]').addEventListener('click',()=>{s.manual=true;v.pause();say(p,'일시정지 · 다시 재생 가능')});
 v.addEventListener('click',()=>{if(v.paused){s.manual=false;s.engaged=false;s.blocked=false;if(v.ended)v.currentTime=0;play(p,true)}else{s.manual=true;v.pause()}});
 v.addEventListener('play',()=>{p.classList.add('film-playing');say(p,'시연 중')});v.addEventListener('pause',()=>{p.classList.remove('film-playing');if(!v.ended)say(p,s.manual?'일시정지 · 다시 재생 가능':'시연 대기')});
 v.addEventListener('ended',()=>{p.classList.remove('film-playing');say(p,'시연 완료 · 결과 화면');s.engaged=true});
 v.addEventListener('timeupdate',()=>{p.style.setProperty('--film-progress',v.duration?100*v.currentTime/v.duration+'%':'0%')});
 v.addEventListener('error',()=>{s.engaged=false;s.blocked=true;say(p,'영상 재생 불가 · 전체 앱 체험 가능')});
 }
 const io='IntersectionObserver'in window?new IntersectionObserver(schedule,{threshold:[0,.15,.35,.55,.75,1]}):null;panels.forEach(p=>io?.observe(p.querySelector('video')));
 window.addEventListener('dc-motion',e=>{off=!e.detail;for(const p of panels){const s=states.get(p);s.engaged=false;if(off)s.v.pause()}schedule()});
 window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',schedule,{passive:true});window.visualViewport?.addEventListener('resize',schedule);schedule();setTimeout(schedule,300);
})();
