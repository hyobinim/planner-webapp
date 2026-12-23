(() => {
  const items=[...document.querySelectorAll('[data-motion]')];
  const inside=new WeakMap();
  const fairyWorlds=[...document.querySelectorAll('.fairy-world')];
  if('IntersectionObserver' in window){const bubbles=new IntersectionObserver(entries=>entries.forEach(e=>e.target.classList.toggle('fairy-awake',e.isIntersecting)),{rootMargin:'100px'});fairyWorlds.forEach(el=>bubbles.observe(el));}else fairyWorlds.forEach(el=>el.classList.add('fairy-awake'));
  let queued=false;
  function activate(el,visible){
    if(visible===inside.get(el))return;
    inside.set(el,visible);
    if(!visible){el.classList.remove('motion-arrival');return;}
    el.classList.remove('motion-arrival');
    void el.offsetWidth;
    el.classList.add('motion-arrival');
  }
  function scan(){
    queued=false;
    const w=window.innerWidth,h=window.innerHeight;
    for(const el of items){
      const r=el.getBoundingClientRect();
      const rail=el.closest('.slide-track');
      const rr=rail?.getBoundingClientRect();
      const left=Math.max(0,rr?rr.left:0,r.left);
      const right=Math.min(w,rr?rr.right:w,r.right);
      let visible=right-left>Math.min(64,r.width*.3)&&r.top<h-40&&r.bottom>55;
      if(el.hasAttribute('data-motion-focus')){
        const top=document.querySelector('.nav')?.getBoundingClientRect().bottom||0;
        const available=Math.max(1,h-top-12);
        const covered=Math.max(0,Math.min(h-12,r.bottom)-Math.max(top,r.top));
        const ratio=covered/Math.max(1,Math.min(r.height,available));
        // Wait until almost the whole comparison panel is actually on screen.
        // Hysteresis prevents the entrance transform itself from resetting the animation.
        visible=visible&&ratio>=(inside.get(el) ? .25 : .96);
      }
      activate(el,visible);
    }
  }
  function schedule(){if(!queued){queued=true;requestAnimationFrame(scan)}}
  if('IntersectionObserver' in window){
    const observer=new IntersectionObserver(schedule,{threshold:[0,.05,.25,.5,.75,.9,.96,1]});
    items.forEach(el=>observer.observe(el));
  }
  window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',schedule,{passive:true});
  window.addEventListener('pageshow',()=>{items.forEach(el=>inside.delete(el));schedule()});
  document.addEventListener('visibilitychange',schedule);
  document.querySelectorAll('.slide-track').forEach(r=>r.addEventListener('scroll',schedule,{passive:true}));
  schedule();setTimeout(scan,300);setTimeout(scan,1200);
  const controls=[document.querySelector('#motionControl'),document.querySelector('#motionControlTop')].filter(Boolean);
  let motionEnabled=true; // This product presentation is intentionally animated; visible toggle always available.
  try{motionEnabled=sessionStorage.getItem('dc-landing-motion')!=='off'}catch{}
  function motionPreference(){document.body.classList.toggle('force-motion',motionEnabled);document.body.classList.toggle('no-motion',!motionEnabled);controls.forEach(c=>{c.hidden=false;c.textContent=motionEnabled?'모션 ON':'모션 OFF';c.setAttribute('aria-pressed',String(motionEnabled))});items.forEach(el=>inside.delete(el));schedule();window.dispatchEvent(new CustomEvent('dc-motion',{detail:motionEnabled}))}
  controls.forEach(c=>c.addEventListener('click',()=>{motionEnabled=!motionEnabled;try{sessionStorage.setItem('dc-landing-motion',motionEnabled?'on':'off')}catch{}motionPreference()}));motionPreference();
  const rail=document.querySelector('.slide-track');
  document.querySelectorAll('[data-slide]').forEach(btn=>btn.addEventListener('click',()=>rail.scrollBy({left:Number(btn.dataset.slide)*(rail.querySelector('.slide').offsetWidth+16),behavior:'smooth'})));
  const parseBtn=document.querySelector('.parse-btn');
  parseBtn?.addEventListener('click',()=>{
    const output=document.querySelector('.parse-output');
    const rows=[...output.children];rows.forEach(r=>{r.style.animation='none';r.style.opacity='.45'});
    void output.offsetWidth;
    rows.forEach((r,i)=>{r.style.animation='';r.style.animationDelay=(i*100)+'ms';r.style.opacity=''});
    parseBtn.textContent='변환 완료';setTimeout(()=>parseBtn.textContent='일정 변환 시연',1500);
  });
  const tasks=document.querySelector('.todo-items');
  function count(){const done=tasks.querySelectorAll('[data-state="done"]').length;document.querySelector('.todo-count').textContent=done+'/'+tasks.children.length+' 완료'}
  const states=['todo','doing','done'],marks={todo:'○',doing:'◐',done:'✔',defer:'→'};
  tasks?.addEventListener('click',e=>{
    const btn=e.target.closest('button'),row=btn?.closest('.todo-row');if(!row)return;
    if(btn.classList.contains('defer'))row.dataset.state=row.dataset.state==='defer'?'todo':'defer';
    else row.dataset.state=states[(states.indexOf(row.dataset.state)+1)%states.length];
    row.querySelector('.state-btn').textContent=marks[row.dataset.state];count();
  });
  document.querySelector('.quick-add')?.addEventListener('submit',e=>{
    e.preventDefault();const input=e.currentTarget.querySelector('input'),name=input.value.trim();if(!name)return;
    const row=document.createElement('div');row.className='todo-row';row.dataset.state='todo';
    const btn=document.createElement('button');btn.type='button';btn.className='state-btn';btn.textContent='○';btn.setAttribute('aria-label','상태 변경');
    const span=document.createElement('span');span.className='task-name';span.textContent=name;
    const defer=document.createElement('button');defer.type='button';defer.className='defer';defer.textContent='미루기';
    row.append(btn,span,defer);tasks.append(row);input.value='';count();
  });if(tasks)count();
  document.querySelector('.template-btn')?.addEventListener('click',e=>{
    const result=document.querySelector('.template-result');result.hidden=!result.hidden;e.currentTarget.textContent=result.hidden?'템플릿 적용 시연':'적용 예시 닫기';
  });
  const calendar=document.querySelector('.cal');
  calendar?.addEventListener('click',e=>{
    const btn=e.target.closest('[data-date]');if(!btn)return;calendar.querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===btn));
    const result=document.querySelector('.cal-result');result.replaceChildren();
    const p=document.createElement('p');p.textContent=btn.classList.contains('event')?'12월 '+btn.dataset.date+'일 · 경제학 강의 09:30–12:00':'12월 '+btn.dataset.date+'일 · 일정 없음';result.append(p);
  });
  const auth=new URLSearchParams(location.search).get('auth');if(auth==='failed'||auth==='required')document.querySelector('#authNotice')?.removeAttribute('hidden');
})();
