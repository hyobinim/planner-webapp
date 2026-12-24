{
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)],B=document.body,NS='http://www.w3.org/2000/svg';
const LEN=JSON.parse($('#clips').textContent),calm=matchMedia('(prefers-reduced-motion: reduce)');
let motion=true;const APP='../common/';

// 시연: 단계마다 한 번 재생되는 움직이는 이미지. 영상이 아니라서 자동재생 제한이나 절전 모드에 막히지 않는다.
const demos=$$('[data-demo]').map(box=>{
  const id=box.dataset.demo,len=LEN[id],li=$$('.steps li',box),scr=$('.screen',box),d={box,id,seen:false,n:0,run:0};let timer=0;const jobs=[];
  d.load=i=>jobs[i]||=fetch(`../common/clips/${id}-${i}.webp`).then(r=>{if(!r.ok)throw 0;return r.blob()}).catch(()=>{jobs[i]=null;return null});
  d.stop=()=>{clearTimeout(timer);d.run++};
  // 시연이 끝나면 같은 자리에서 진짜 앱으로 바뀐다
  const more=document.createElement('li');more.className='try-it';more.innerHTML='<button type="button">이제 직접 눌러 보세요</button>';$('.steps',box).append(more);
  d.live=()=>{d.stop();li.forEach(l=>l.classList.remove('on'));more.classList.add('on');if(d.isLive)return;d.isLive=true;
    const f=document.createElement('iframe'),run=d.run;f.title=id+' 직접 체험';f.className='app';f.src=APP+'demo/index.html#'+id;scr.append(f);d.fit();
    f.onload=()=>setTimeout(()=>{if(!d.isLive||run!==d.run&&!d.touched)return;box.classList.add('is-live');pulse(box)},900);
    const c=document.createElement('button');c.type='button';c.className='open';c.innerHTML='<span>크게 열어서 써 보기</span>';c.onclick=()=>full(APP+'demo/index.html#'+id);scr.append(c)};
  d.fit=()=>{const f=$('.app',scr);if(f)f.style.transform=`scale(${scr.clientWidth/390})`};new ResizeObserver(()=>d.fit()).observe(scr);
  d.back=()=>{d.isLive=d.touched=false;more.classList.remove('on');box.classList.remove('is-live')};
  $('button',more).onclick=()=>d.live();
  d.play=async i=>{
    d.back();d.stop();const run=d.run;d.n=i;li.forEach((l,k)=>l.classList.remove('on'));
    const blob=motion&&await d.load(i);if(run!==d.run)return;
    const img=new Image(560,1213),url=blob?URL.createObjectURL(blob):'';img.alt=$('img',scr)?.alt||'';
    img.src=url||(motion?`../common/clips/${id}-${i}.webp`:`../common/clips/${id}-${i}.jpg`);
    await new Promise(r=>{img.onload=img.onerror=r});if(run!==d.run){if(url)URL.revokeObjectURL(url);return}
    scr.replaceChildren(img);li[i].style.setProperty('--d',len[i]+'s');li[i].classList.add('on');pulse(box);
    if(url)setTimeout(()=>URL.revokeObjectURL(url),len[i]*1000+4000);
    if(motion){const last=i===len.length-1;if(!last)d.load(i+1);timer=setTimeout(()=>last?d.live():d.play(i+1),len[i]*1000+(last?900:350))}
  };
  li.forEach((l,i)=>$('button',l).onclick=()=>d.play(i));box.demo=d;return d});
new IntersectionObserver(es=>es.forEach(e=>e.isIntersecting&&e.target.closest('[data-demo]').demo.load(0)),{rootMargin:'100% 0px'}).observe($('.screen'));
const view=new IntersectionObserver(es=>es.forEach(e=>{const d=e.target.closest('[data-demo]').demo,on=e.isIntersecting;if(on===d.seen)return;d.seen=on;if(d.touched)return;on?d.play(0):d.stop()}),{threshold:.2});
demos.forEach(d=>view.observe($('.screen',d.box)));

// 앱 안을 누르기 시작하면, 스크롤했다 돌아와도 그대로 둔다
addEventListener('blur',()=>setTimeout(()=>{const f=document.activeElement,d=f&&f.closest&&f.closest('[data-demo]')?.demo;if(d&&f.matches('.app'))d.touched=true}));
// 화면 가득 열기
function full(src){let g=$('#full');if(!g){g=document.createElement('dialog');g.id='full';g.innerHTML='<div class="top"><b>직접 체험</b><button type="button">닫기</button></div><div class="fill"></div>';B.append(g);$('button',g).onclick=()=>g.close();g.addEventListener('close',()=>$('.fill',g).replaceChildren())}const f=document.createElement('iframe');f.title='직접 체험';f.src=src;$('.fill',g).replaceChildren(f);g.showModal()}

// 기능 고르기
const tabs=$$('.tabs button');
function pick(b){tabs.forEach(t=>{const on=t===b;t.setAttribute('aria-selected',on);t.tabIndex=on?0:-1;$('#'+t.getAttribute('aria-controls')).hidden=!on});const r=b.parentNode;r.scrollTo({left:b.offsetLeft-r.clientWidth/2+b.offsetWidth/2,behavior:'smooth'});const x=$('#'+b.getAttribute('aria-controls'));if(motion&&x.animate){$('.phone',x).animate([{transform:'perspective(1200px) translateX(90px) rotateY(-50deg)',opacity:0},{transform:'none',opacity:1}],{duration:800,easing:'cubic-bezier(.2,.9,.25,1)'});$('.copy',x).animate([{transform:'translateY(26px)',opacity:0},{transform:'none',opacity:1}],{duration:600,easing:'ease-out'})}}
tabs.forEach((t,i)=>{t.onclick=()=>pick(t);t.onkeydown=e=>{const k={ArrowRight:1,ArrowLeft:-1}[e.key];if(k){const n=tabs[(i+k+tabs.length)%tabs.length];pick(n);n.focus()}}});tabs.forEach((t,i)=>t.tabIndex=i?-1:0);
$$('a[href^="#live-"]').forEach(a=>a.addEventListener('click',()=>{const t=$('#tab-'+a.hash.slice(6));if(t)pick(t)}));

// 실제 앱 체험
const app=$('#app');let frame=null;
const fit=()=>{if(!frame)return;const w=app.clientWidth,h=app.clientHeight,k=w<600?w/390:1;frame.style.cssText=`width:${w/k}px;height:${h/k}px;transform:scale(${k})`};
function openApp(n){frame=document.createElement('iframe');frame.title=n==='demo'?'daycirclet 예시 하루':'daycirclet 빈 하루';frame.src=APP+n+'/index.html#clock';app.replaceChildren(frame);fit();$$('[data-app]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.app===n))}
$$('[data-app]').forEach(b=>b.onclick=()=>openApp(b.dataset.app));addEventListener('resize',fit);$('#wide').onclick=()=>full(APP+($('[data-app][aria-pressed=true]').dataset.app)+'/index.html#clock');
new IntersectionObserver(([e],o)=>{if(e.isIntersecting){o.disconnect();if(!frame)openApp('demo')}},{rootMargin:'50% 0px'}).observe(app);

// 예시 하루
const C={s:'#E5E7EB',p:'#C4E4EB',m:'#D8D3CE',c:'#FCE1B6',g:'#CBE0BC',w:'#D2B49A',r:'#F8C9D8'};
const DAY=[[0,7.5,'s','잠'],[7.5,8.5,'p','아침 준비'],[8.5,9.5,'m','등교'],[9.5,12,'c','수업'],[12,13,'s','점심'],[13,15,'g','도서관 과제'],[15,16,'m','귀가'],[16,17,'w','운동'],[17,19,'g','수학 공부'],[19,20,'s','저녁'],[20,21,'g','영어 복습'],[21,23,'r','휴식'],[23,24,'p','취침 준비']];
const clamp=x=>Math.min(1,Math.max(0,x));
const el=(n,a)=>{const e=document.createElementNS(NS,n);for(const k in a)e.setAttribute(k,a[k]);return e};
// 도넛 장면: 시간 순서대로 차오른 뒤, 일정이 하나씩 튀어나온다
const rs=$('.ring svg'),q=(h,r)=>[230+r*Math.sin(h*Math.PI/12),230-r*Math.cos(h*Math.PI/12)],txt=(x,y,c,t='')=>{const e=el('text',{x,y,class:c,'text-anchor':'middle','dominant-baseline':'central'});e.textContent=t;return e};
const clock=h=>String(Math.floor(h)).padStart(2,'0')+':'+(h%1?'30':'00'),INK={s:'#4B5563',p:'#164E63',m:'#443E39',c:'#7A5216',g:'#2E4A28',w:'#4A3423',r:'#6E2440'};
rs.append(el('circle',{cx:230,cy:230,r:228,fill:'#fff'}),el('circle',{cx:230,cy:230,r:192,fill:'#f4f3ef'}));
for(let h=0;h<24;h+=3)rs.append(txt(...q(h,210),'hr',h));
const c1=txt(230,220,'c1'),c2=txt(230,248,'c2'),rh=el('line',{stroke:'#ef4444','stroke-width':3.5,'stroke-linecap':'round'});let rr=0,rt=0,rseen=false;
const parts=DAY.map((d,i)=>{const[s0,e0,c,n]=d,g=el('g',{class:'pie',role:'button',tabindex:0,'aria-label':`${n} ${clock(s0)}부터 ${clock(e0)}까지`}),p=el('path',{fill:C[c],stroke:'#fff','stroke-width':2}),w=n.length>4&&n.includes(' ')&&e0-s0<3?n.split(' '):[n];g.append(p);
  const ls=e0-s0>=1?w.map((t,k)=>{const[x,y]=q((s0+e0)/2,146),l=txt(x,y+(k-(w.length-1)/2)*15,'',t);l.style.fill=INK[c];l.style.fontSize=e0-s0<2?'10.5px':'';g.append(l);return l}):[];
  const o={g,p,ls,i,s:s0,e:e0,n};g.onclick=()=>{fin();show(i);rt=setTimeout(()=>tour(i+1),4200)};g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();g.onclick()}};rs.append(g);return o});
rs.append(el('circle',{cx:230,cy:230,r:98,fill:'#fff'}),rh,c1,c2);
const shape=(s,e,R)=>{const b=e-s>12?1:0,[a,c]=q(s,R),[d,f]=q(e,R),[g,h]=q(e,100),[i,j]=q(s,100);return`M${a} ${c}A${R} ${R} 0 ${b} 1 ${d} ${f}L${g} ${h}A100 100 0 ${b} 0 ${i} ${j}Z`};
function paint(h){parts.forEach(o=>{const e=Math.min(o.e,h),k=clamp((h-o.s)/1.8),back=1+2.2*(k-1)**3+1.2*(k-1)**2;o.g.style.display=e>o.s+.02?'':'none';if(e>o.s+.02)o.p.setAttribute('d',shape(o.s,e,108+82*back));o.ls.forEach(l=>l.style.opacity=h>=o.e?1:0)});const[a,b]=q(h,100),[c,d]=q(h,196);for(const[k,v]of Object.entries({x1:a,y1:b,x2:c,y2:d}))rh.setAttribute(k,v)}
function show(i){parts.forEach(o=>{const m=(o.s+o.e)*Math.PI/24,on=o.i===i;o.g.style.transform=on?`translate(${12*Math.sin(m)}px,${-12*Math.cos(m)}px)`:''});const o=parts[i];c1.textContent=o.n;c2.textContent=`${clock(o.s)} – ${clock(o.e)}`}
function fin(){cancelAnimationFrame(rr);clearTimeout(rt);paint(26);rh.style.display='none'}
function tour(i){clearTimeout(rt);if(!rseen||!motion)return;show(i%parts.length);rt=setTimeout(()=>i%parts.length===parts.length-1?fillRing():tour(i+1),1700)}
function fillRing(){cancelAnimationFrame(rr);clearTimeout(rt);parts.forEach(o=>o.g.style.transform='');if(!motion){fin();show(3);return}
  let t0=0;rh.style.display='';const step=n=>{t0||=n;const t=clamp((n-t0)/4200),h=24*(t<.5?2*t*t:1-((-2*t+2)**2)/2);paint(h+(t>=1?2:0));const o=DAY.find(x=>h<=x[1])||DAY[12];c1.textContent=o[3];c2.textContent=clock(Math.floor(h*2)/2%24);if(t<1)rr=requestAnimationFrame(step);else{fin();c1.textContent='오늘';c2.textContent='일정 '+DAY.length+'개';rt=setTimeout(()=>tour(3),1500)}};rr=requestAnimationFrame(step)}
paint(0);new IntersectionObserver(([e])=>{if(e.isIntersecting===rseen)return;rseen=e.isIntersecting;if(rseen)fillRing();else{cancelAnimationFrame(rr);clearTimeout(rt)}},{threshold:.35}).observe(rs);

// 오프닝: 빛줄기가 한 점으로 모여 터지고, 그 자리에서 휴대폰이 솟아오른다
const hero=$('#top'),Q=(...a)=>$(a.join(','),hero);let raf=0,running=[];
function heroStart(){B.classList.add('motion-reset');void hero.offsetHeight;B.classList.remove('motion-reset')}
function endIntro(){cancelAnimationFrame(raf);running.forEach(a=>a.cancel());running=[];const c=$('#burst');if(c)c.hidden=true}
function runIntro(){
  endIntro();scrollTo({top:0,behavior:'instant'});heroStart();if(!motion)return;
  // 테마의 한 번짜리 등장 효과는 끝난 상태로 두고, 계속 도는 효과만 남긴다
  document.getAnimations().forEach(a=>{const f=a.effect;if(f&&hero.contains(f.target)&&f.getComputedTiming().endTime!==Infinity)a.finish()});
  const main=Q('.primary-device','.ref-main-phone','.midnight-primary'),sub=Q('.companion','.ref-companion','.midnight-secondary'),h1=$('h1',hero),a=hero.getBoundingClientRect(),b=(main||hero).getBoundingClientRect();
  if(!h1.dataset.split){h1.dataset.split=1;h1.innerHTML=h1.innerHTML.split(/<br\s*\/?>/).map(t=>`<span style="display:inline-block">${t}</span>`).join('<br>')}
  const go=(e,k,delay,duration=1200,easing='cubic-bezier(.16,1,.3,1)')=>{if(e)running.push(e.animate([{...k,offset:0}],{delay,duration,easing,fill:'backwards'}))};
  // 시작 모습만 주고, 끝은 테마의 원래 자리로 돌려보낸다
  $$('h1>span',hero).forEach((e,i)=>go(e,{opacity:0,translate:'0 70px',scale:'.86',filter:'blur(14px)'},420+i*170));
  $$('p,a,button',h1.parentNode).forEach((e,i)=>go(e,{opacity:0,translate:'0 34px'},900+i*90,900));
  go(main,{opacity:0,translate:'0 46vh',rotate:'-34deg',scale:'.35'},620,1700);
  go(sub,{opacity:0,translate:'45vw 12vh',rotate:'38deg',scale:'.4'},980,1500);
  $$('.float-card,.ref-float',hero).forEach((e,i)=>go(e,{opacity:0,scale:'.2',translate:'90px 0'},1350+i*150,900,'cubic-bezier(.3,1.5,.5,1)'));
  let cv=$('#burst');if(!cv){cv=document.createElement('canvas');cv.id='burst';cv.setAttribute('aria-hidden','true');hero.append(cv)}
  cv.hidden=false;const g=cv.getContext('2d'),w=cv.width=hero.clientWidth,h=cv.height=hero.clientHeight;cv.style.height=h+'px';
  const cx=b.left-a.left+b.width/2,cy=Math.min(innerHeight*.72,b.top-a.top+b.height/2),R=Math.hypot(w,innerHeight)*.75;
  const rays=Array.from({length:w<761?22:40},(_,i)=>({a:i*2.399,s:.75+Math.random()*.5,d:Math.random()*.25,c:HUE[i%3]}));let t0=0;
  const step=n=>{t0||=n;const t=(n-t0)/1000;g.clearRect(0,0,w,h);g.globalCompositeOperation=lav?'source-over':'lighter';g.lineCap='round';
    const line=(p,q,c,al,wd)=>{for(const[m,o]of[[4,.16],[1,1]]){g.strokeStyle=`rgba(${c},${al*o})`;g.lineWidth=wd*m;g.beginPath();g.moveTo(...p);g.lineTo(...q);g.stroke()}};
    rays.forEach(r=>{const at=z=>{const d=R*(1-z)**1.5*r.s,A=r.a+z*2.6;return[cx+d*Math.cos(A),cy+d*Math.sin(A)*.8]},z=clamp((t-r.d)/.8);
      if(z>0&&z<1)for(let k=0;k<12;k++)line(at(Math.max(0,z-k*.016)),at(Math.max(0,z-(k+1)*.016)),r.c,(1-k/12)*.9,3);
      const o=clamp((t-.95-r.d*.4)/1.1);if(o>0&&o<1){const e=1-(1-o)**3,f=x=>[cx+R*x*r.s*Math.cos(r.a),cy+R*x*r.s*Math.sin(r.a)*.8];line(f(e),f(Math.max(0,e-.13*(1-o))),r.c,1-o,2.6)}});
    const f=clamp((t-.85)/.9);if(f>0&&f<1){const r=90+f*R*.55,q=g.createRadialGradient(cx,cy,0,cx,cy,r),al=(1-f)**2;q.addColorStop(0,`rgba(255,255,255,${al})`);q.addColorStop(.3,`rgba(${HUE[0]},${al*.55})`);q.addColorStop(1,`rgba(${HUE[0]},0)`);g.fillStyle=q;g.fillRect(0,0,w,h);
      for(const m of[1,.66]){g.strokeStyle=`rgba(${HUE[m===1?1:2]},${(1-f)*.8})`;g.lineWidth=1+5*(1-f);g.beginPath();g.ellipse(cx,cy,R*f*m,R*f*m*.6,-.35,0,7);g.stroke()}}
    if(t<2.5)raf=requestAnimationFrame(step);else cv.hidden=true};
  raf=requestAnimationFrame(step)}
$$('.opening-replay').forEach(b=>b.onclick=()=>{setMotion(true);runIntro()});

// 장면 연출: 배경이 흐르고, 빛줄기가 궤도를 돌고, 제목·휴대폰·단계가 차례로 들어온다
B.classList.add('fx');const dark=B.classList.contains('theme-d'),lav=B.classList.contains('theme-a');
const HUE=dark?['177,92,255','70,225,255','255,92,205']:lav?['139,92,246','217,130,235','120,130,255']:['150,240,255','255,255,255','90,190,255'];
$$('.page h2,.page h3,.closing h2').forEach(h=>{h.innerHTML=h.innerHTML.split(/<br>/).map((t,k)=>`<span class="ln"><span style="--k:${k}">${t}</span></span>`).join('<br>')});
$$('.steps li,.tabs button,.devices img').forEach(e=>e.style.setProperty('--k',[...e.parentNode.children].indexOf(e)));
const bar=document.createElement('div');bar.id='bar';B.append(bar);
const scenes=$$('.sec,.closing').map((s,n)=>{const art=$('.art',s),pic=document.createElement('i'),cv=document.createElement('canvas');pic.className='pic';art.append(pic,cv);
  return{s,n,cv,kind:s.dataset.kind||'orbit',g:cv.getContext('2d'),live:false,dots:Array.from({length:innerWidth<761?14:30},()=>({x:Math.random(),y:Math.random(),r:Math.random(),v:.3+Math.random()}))}});
const size=o=>{const w=o.cv.clientWidth,h=o.cv.clientHeight,f=[...o.s.querySelectorAll('.show,.ring,.devices,.window')].find(e=>e.offsetWidth);if(o.cv.width!==w||o.cv.height!==h){o.cv.width=w;o.cv.height=h}
  if(f){const a=o.cv.getBoundingClientRect(),b=f.getBoundingClientRect(),k=a.width/(w||1);o.f=[(b.left+b.width/2-a.left)/k,(b.top+b.height/2-a.top)/k,Math.max(b.width*.62,Math.min(w*.3,340)),b.height*(b.height>b.width?.4:.52)]}else o.f=[w/2,h*.88,w*.62,h*.045];o.flat=!f||f.matches('.devices');if(f&&o.flat){o.f[1]+=o.f[3]*.55;o.f[3]*=.7}};
function draw(o,t){const{g,cv,f:[cx,cy,rx,ry]}=o,w=cv.width,h=cv.height;g.clearRect(0,0,w,h);g.globalCompositeOperation=lav?'source-over':'lighter';g.lineCap='butt';
  o.dots.forEach((d,k)=>{if(o.flat&&Math.abs(d.x-.5)<.3)return;if(dark){g.fillStyle=`rgba(${HUE[k%3]},${.15+.75*Math.abs(Math.sin(t*d.v+k))})`;g.beginPath();g.arc(d.x*w,((d.y*h-t*6*d.v)%h+h)%h,.7+d.r*1.5,0,7);g.fill()}
    else{const r=3+d.r*d.r*17,y=h+30-((d.y*h+t*26*d.v)%(h+60)),x=d.x*w+Math.sin(t*d.v+k)*16;g.strokeStyle=`rgba(${HUE[k%3]},.5)`;g.fillStyle=`rgba(${lav?'255,255,255':HUE[k%3]},.13)`;g.lineWidth=1.2;g.beginPath();g.arc(x,y,r,0,7);g.fill();g.stroke();g.fillStyle='rgba(255,255,255,.8)';g.beginPath();g.arc(x-r*.35,y-r*.35,r*.16,0,7);g.fill()}});
  const dot=(x,y,r,c,al)=>{const gl=g.createRadialGradient(x,y,0,x,y,r);gl.addColorStop(0,`rgba(255,255,255,${al})`);gl.addColorStop(.3,`rgba(${HUE[c]},${al*.7})`);gl.addColorStop(1,`rgba(${HUE[c]},0)`);g.fillStyle=gl;g.fillRect(x-r,y-r,r*2,r*2)};
  // 붙여넣기: 여러 줄이 휴대폰 안으로 흘러 들어간다
  if(o.kind==='flow')for(let c=0;c<9;c++){const T=((t*.34+c/9)%1),y0=cy+(c-4)*ry*.42,at=z=>{z=clamp(z);const e=z*z*(3-2*z);return[cx-rx*2.1+rx*2.1*z,y0+(cy-y0)*e+Math.sin(z*5+c)*14*(1-z)]};
    for(let j=0;j<26;j++){const z=T*1.25-j*.011;if(z<=0||z>=1)continue;const al=(1-j/26)*Math.min(1,z*5)*Math.min(1,(1-z)*6);for(const[wd,k]of[[9,.12],[2.4,.85]]){g.strokeStyle=`rgba(${HUE[c%3]},${al*k})`;g.lineWidth=wd;g.beginPath();g.moveTo(...at(z));g.lineTo(...at(z-.012));g.stroke()}}
    if(T*1.25<1)dot(...at(T*1.25),16,c%3,Math.min(1,(1-T*1.25)*6))}
  // AI 계획: 흩어진 점이 휴대폰 양옆에 가지런히 정리된다
  if(o.kind==='gather')for(let i=0;i<60;i++){const u=(t%7)/7,k=clamp(u<.7?(u*7-.3-i*.018)/1.3:1-(u*7-5.6-i*.008)/.9),e=k<.5?4*k*k*k:1-(-2*k+2)**3/2,sd=i%2?1:-1,row=Math.floor(i/2)%10,col=Math.floor(i/20),X=cx+sd*(rx*.92+col*26),Y=cy+(row-4.5)*ry*.2,a=i*2.4,R2=rx*(.9+((i*37)%50)/60),sx=cx+R2*1.25*Math.cos(a+t*.12),sy=cy+R2*Math.sin(a+t*.12);dot(sx+(X-sx)*e,sy+(Y-sy)*e,8+5*e,(col+(i%2))%3,.55+.4*e)}
  // 시간표·도넛: 시곗바늘처럼 둘레를 도는 빛줄기
  if(o.kind==='orbit')for(let c=0;c<3;c++){const tilt=(-.5+c*.52+o.n*.35)*(o.flat?.05:1),A=rx*(1+c*.13),E=ry*(.62+c*.2),dir=c%2?-1:1,a0=dir*t*(.75+c*.18)+c*2.1+o.n,co=Math.cos(tilt),si=Math.sin(tilt),at=a=>[cx+A*Math.cos(a)*co-E*Math.sin(a)*si,cy+A*Math.cos(a)*si+E*Math.sin(a)*co],N=44;
    let p=at(a0);for(let j=1;j<=N;j++){const q=at(a0-dir*j*.045),z=1-j/N;for(const[wd,al]of[[15,.09],[5,.24],[2,.85]]){g.strokeStyle=`rgba(${HUE[c]},${al*z*z})`;g.lineWidth=wd*(.35+.65*z);g.beginPath();g.moveTo(...p);g.lineTo(...q);g.stroke()}p=q}
    const[x,y]=at(a0),gl=g.createRadialGradient(x,y,0,x,y,20);gl.addColorStop(0,lav?`rgba(${HUE[c]},.95)`:'rgba(255,255,255,1)');gl.addColorStop(.25,`rgba(${HUE[c]},.6)`);gl.addColorStop(1,`rgba(${HUE[c]},0)`);g.fillStyle=gl;g.fillRect(x-20,y-20,40,40)}
  if(dark){const T=(t+o.n*1.3)%3.6,z=T/1.1;if(z<1){const x=w*(1.05-z*.8),y=h*(.06+z*.42),L=170*Math.sin(z*Math.PI),gr=g.createLinearGradient(x,y,x+L,y-L*.5);gr.addColorStop(0,'rgba(255,255,255,.95)');gr.addColorStop(1,'rgba(120,180,255,0)');g.strokeStyle=gr;g.lineWidth=2;g.beginPath();g.moveTo(x,y);g.lineTo(x+L,y-L*.5);g.stroke()}}}
let loop=0,tick=0;const frameFx=n=>{loop=0;if(!motion)return;const on=scenes.filter(o=>o.live);if(!on.length)return;if(tick++%20===0)on.forEach(size);on.forEach(o=>draw(o,n/1000));loop=requestAnimationFrame(frameFx)};
const wake=()=>{if(!loop&&motion)loop=requestAnimationFrame(frameFx)};
const onScroll=()=>{const H=innerHeight;bar.style.transform=`scaleX(${scrollY/Math.max(1,document.documentElement.scrollHeight-H)})`;scenes.forEach(o=>{if(!o.live)return;const r=o.s.getBoundingClientRect();o.s.style.setProperty('--p',Math.max(-1,Math.min(1,(r.top+r.height/2-H/2)/H)).toFixed(3))})};
addEventListener('scroll',onScroll,{passive:true});addEventListener('resize',()=>{tick=0;onScroll()});
const stage=new IntersectionObserver(es=>es.forEach(e=>{const o=scenes.find(x=>x.s===e.target);o.live=e.isIntersecting;o.s.classList.toggle('live',o.live);if(!o.live)o.s.classList.remove('go');else if(e.intersectionRect.height>innerHeight*.22)o.s.classList.add('go');if(o.live){size(o);onScroll();wake()}}),{threshold:[0,.1,.2,.3,.5]});
scenes.forEach(o=>stage.observe(o.s));
// 단계가 바뀔 때 휴대폰이 살짝 튀고 빛이 퍼진다
function pulse(box){const ph=$('.phone',box);if(!motion||!ph)return;ph.animate([{scale:1},{scale:1.035},{scale:1}],{duration:620,easing:'cubic-bezier(.3,1.4,.5,1)'});const w=document.createElement('i');w.className='wave';ph.parentNode.append(w);setTimeout(()=>w.remove(),1300)}

// 모션 켜기/끄기
const tg=$('#motionControlTop');
function setMotion(on,force=true){motion=on;B.classList.toggle('no-motion',!on);B.classList.toggle('force-motion',on&&force);tg.textContent=on?'모션 ON':'모션 OFF';tg.setAttribute('aria-pressed',on);demos.forEach(d=>{if(d.seen)d.play(d.n)});if(rseen)fillRing();if(on)wake();else endIntro(),scenes.forEach(o=>o.g.clearRect(0,0,o.cv.width,o.cv.height))}
tg.onclick=()=>setMotion(!motion);setMotion(true,!calm.matches);
// 테마 탭 안에서 열렸을 때: 보고 있는 위치를 알려주고, 탭을 바꾸면 같은 자리에서 이어 본다
if(parent!==window){
  const marks=[$('#top'),...$$('.sec,.closing')],tell=m=>parent.postMessage({daycirclet:m},'*');let q=0,sent=true;
  const where=()=>{q=0;const y=innerHeight*.35;let i=0;marks.forEach((s,k)=>{if(s.getBoundingClientRect().top<=y)i=k});const r=marks[i].getBoundingClientRect();tell({pos:scrollY<40?null:[i,(y-r.top)/r.height]})};
  addEventListener('scroll',()=>{q||=requestAnimationFrame(where)},{passive:true});
  tg.addEventListener('click',()=>tell({motion}));
  addEventListener('message',e=>{const m=e.source===parent&&e.data&&e.data.daycirclet;if(!m||!('go'in m))return;
    if(m.motion!==motion)setMotion(m.motion);
    dispatchEvent(new Event('resize'));
    if(!m.go){runIntro();return}
    endIntro();const r=marks[m.go[0]].getBoundingClientRect();scrollTo({top:scrollY+r.top+r.height*m.go[1]-innerHeight*.35,behavior:'instant'})});
}
if(!location.hash)runIntro();else{const t=location.hash.startsWith('#live-')&&$('#tab-'+location.hash.slice(6));if(t)pick(t)}
}
