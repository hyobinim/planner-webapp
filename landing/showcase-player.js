(()=>{
 const panels=[...document.querySelectorAll('[data-showcase]')];let off=document.body.classList.contains('no-motion'),scheduled=false;
 const state=new WeakMap(panels.map(p=>[p,{loaded:false,started:false,ready:false,paused:false}]));
 const frame=p=>p.querySelector('iframe');
 function msg(p,action){frame(p).contentWindow?.postMessage({type:'dc-showcase-control',action},location.origin)}
 function load(p){const s=state.get(p);if(s.loaded)return;s.loaded=true;frame(p).src=frame(p).dataset.src;}
 function active(p){const r=p.querySelector('[data-film-focus]').getBoundingClientRect(),h=window.visualViewport?.height||innerHeight,top=document.querySelector('.nav').getBoundingClientRect().bottom;return Math.max(0,Math.min(h-12,r.bottom)-Math.max(top,r.top))/Math.max(1,Math.min(r.height,h-top-12))>=.88}
 function start(p){const s=state.get(p);if(s.started||!s.ready||s.paused||off||!active(p))return;s.started=true;p.classList.add('film-active');msg(p,'play')}
 function scan(){scheduled=false;for(const p of panels){const r=p.getBoundingClientRect();if(r.top<innerHeight*1.4&&r.bottom>-100)load(p);if(active(p))start(p);else if((r.bottom<-innerHeight||r.top>innerHeight*2.6)&&state.get(p).loaded){msg(p,'pause');frame(p).src='about:blank';Object.assign(state.get(p),{loaded:false,ready:false,started:false,paused:false});p.classList.remove('film-ready','film-active','film-playing');p.querySelector('[data-status]').textContent='시연 대기'}}}
 function schedule(){if(!scheduled){scheduled=true;requestAnimationFrame(scan)}}
 const io='IntersectionObserver'in window?new IntersectionObserver(schedule,{threshold:[0,.2,.5,.75,.9,1]}):null;
 panels.forEach(p=>{io?.observe(p.querySelector('[data-film-focus]'));p.querySelector('[data-play]').addEventListener('click',()=>{const s=state.get(p);Object.assign(s,{loaded:true,ready:false,started:false,paused:false});p.classList.remove('film-ready','film-active');frame(p).src=frame(p).dataset.src+'&replay='+Date.now();p.querySelector('[data-status]').textContent='시연 다시 준비 중';});p.querySelector('[data-pause]').addEventListener('click',()=>{state.get(p).paused=true;msg(p,'pause');p.querySelector('[data-status]').textContent='일시정지 · 직접 조작 가능';});});
 window.addEventListener('message',e=>{if(e.origin!==location.origin||e.data?.type!=='dc-showcase')return;const p=panels.find(x=>frame(x).contentWindow===e.source&&x.dataset.showcase===e.data.scene);if(!p)return;const s=state.get(p);p.querySelector('[data-status]').textContent=e.data.label||'';if(e.data.state==='ready'){s.ready=true;p.classList.add('film-ready');start(p)}if(e.data.state==='playing')p.classList.add('film-playing');else p.classList.remove('film-playing');});
 window.addEventListener('dc-motion',e=>{off=!e.detail;panels.forEach(p=>{if(off&&state.get(p).started)msg(p,'pause')});schedule()});
 window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',schedule,{passive:true});window.visualViewport?.addEventListener('resize',schedule);schedule();setTimeout(scan,300);setTimeout(scan,1200);
})();
