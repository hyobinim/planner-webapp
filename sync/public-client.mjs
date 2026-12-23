import {capture,mergeSnapshots,storageUpdates,same,EMPTY,validateSnapshot,KEYS,automaticMeta,assertLocalContinuity} from './model.mjs?v=autosync-1';
const ACCOUNT=document.querySelector('meta[name="dc-account"]')?.content;
if(!/^[a-f0-9]{64}$/.test(ACCOUNT||''))throw Error('Invalid account namespace');
const prefix='dc_'+ACCOUNT+'_';
const storage={getItem:k=>window.localStorage.getItem(prefix+k),setItem:(k,v)=>window.localStorage.setItem(prefix+k,v),removeItem:k=>window.localStorage.removeItem(prefix+k)};
const META='planner_sync_meta_v1', BACKUP='planner_sync_checkpoint_v1', INITIAL_BACKUP='planner_sync_initial_backup_v1', CONFLICT_BACKUP='planner_sync_conflict_backup_v1';
const $=id=>document.getElementById(id);
let leaving=false, meta=null, metaUnreadable=false, otherTab=false, busy=false, pending=null, conflict=null, lastInput=Date.now(), retryTimer=null;
try{meta=JSON.parse(storage.getItem(META)||'null')}catch{metaUnreadable=true}
const label={categories:'카테고리',templates:'템플릿',routines:'루틴',spCats:'할 일 분류',tokenStats:'분류 학습',bulkOverrides:'분류 규칙',alertOptions:'알림 설정',animation:'애니메이션'};
function status(s,attention=false){
  $('syncStatus').textContent=s;
  const button=$('btnBriefing');
  if(button){button.title=attention?'동기화 확인 필요: '+s:'설정';button.setAttribute('aria-label',attention?'설정 · 동기화 확인 필요':'설정');const dot=$('syncAttention');if(dot)dot.hidden=!attention}
  if(attention){const panel=$('syncStatus')?.closest('details');if(panel)panel.open=true}
}
function retrySoon(){clearTimeout(retryTimer);retryTimer=setTimeout(()=>round(),3500)}
function rawValues(){return Object.fromEntries(Object.values(KEYS).map(k=>[k,storage.getItem(k)]))}
function setMeta(m){storage.setItem(META,JSON.stringify(m));meta=m}
function accountCheck(res,account){if(res.account!==account)throw Error('로그인 계정이 변경되었습니다. 동기화를 중지했어요.');return res}
async function api(path,body){
  const res=await fetch('/api/'+path,{method:body?'PUT':'GET',credentials:'same-origin',cache:'no-store',headers:body?{'Content-Type':'application/json'}:{Accept:'application/json'},body:body?JSON.stringify(body):undefined});
  if(res.status===401||res.status===403||!res.headers.get('content-type')?.includes('application/json'))throw Error('로그인 또는 접근 권한을 확인해주세요.');
  if(res.status===413)throw Error('데이터 용량 한도에 도달했어요. 백업을 저장해주세요.');
  if(!res.ok&&res.status!==409)throw Error('서버 연결 실패 · 기기 데이터는 유지됩니다.');
  return {...await res.json(),retry:res.status===409};
}
function apply(snapshot,next){
  const updates=storageUpdates(storage,snapshot),old={};
  for(const k of Object.keys(updates))old[k]=storage.getItem(k);
  // Persist a recoverable checkpoint before touching any synchronized value.
  storage.setItem(BACKUP,JSON.stringify({at:new Date().toISOString(),values:old}));
  try{
    for(const [k,v] of Object.entries(updates))v===null?storage.removeItem(k):storage.setItem(k,v);
    setMeta(next);
  }catch(e){for(const [k,v] of Object.entries(old))v===null?storage.removeItem(k):storage.setItem(k,v);throw e}
  location.reload();
}
function canAutoApply(){
  if(document.visibilityState!=='visible'||Date.now()-lastInput<2500)return false;
  if(document.getElementById('tab-planner')?.classList.contains('hidden'))return false;
  if(otherTab)return false;
  if(document.activeElement?.matches('input,textarea,select,[contenteditable=true]'))return false;
  if([...document.querySelectorAll('[id$="Modal"],[role=dialog]')].some(e=>e.getClientRects().length>0))return false;
  return true;
}
function displayConflict(conflicts){
  conflict=conflicts;
  const root=$('syncConflicts');root.replaceChildren();
  for(const c of conflicts){
    const line=document.createElement('label');line.className='sync-choice';
    const title=document.createElement('span');title.textContent=c.area==='days'?c.key:label[c.key]||c.key;
    const sel=document.createElement('select');sel.dataset.conflict=c.id;
    for(const [v,t] of [['','선택'],['local','이 기기'],['remote','클라우드']]){const o=document.createElement('option');o.value=v;o.textContent=t;sel.append(o)}
    const preview=document.createElement('details');const summary=document.createElement('summary');summary.textContent='비교';preview.append(summary);
    for(const [name,value] of [['이 기기',c.local],['클라우드',c.remote]]){const pre=document.createElement('pre');pre.textContent=name+'\n'+(value===undefined?'삭제됨':JSON.stringify(value,null,2));preview.append(pre)}
    line.append(title,sel,preview);root.append(line);
  }
  $('syncResolve').hidden=false;
  status('동시 수정 발견 · 선택할 때까지 자동 저장을 멈춥니다.',true);
}
function clearConflict(){conflict=null;$('syncConflicts').replaceChildren();$('syncResolve').hidden=true}
async function round({force=false,choices=null,expected=null}={}){
  if(leaving||otherTab||busy||!meta?.enabled)return;
  if(!navigator.onLine){status('오프라인 · 이 기기에 저장 중',true);return}
  if(conflict&&!choices)return;
  if(!force&&document.visibilityState!=='visible')return;
  busy=true;
  try{
    assertLocalContinuity(storage,meta.base);
    const local=capture(storage), account=meta.account;
    const remote=accountCheck(await api('sync'),account);
    if(leaving)return;
    if(!Number.isSafeInteger(remote.revision)||remote.revision<meta.revision||(!remote.snapshot&&meta.revision!==0))throw Error('클라우드 저장 기록이 변경되었어요. 데이터 보호를 위해 동기화를 중단합니다.');
    if(expected&&(!same(local,expected.local)||remote.revision!==expected.revision)){clearConflict();status('데이터가 다시 변경되어 비교를 갱신합니다.',true);retrySoon();return}
    const server=remote.snapshot||EMPTY;
    const {snapshot,conflicts}=mergeSnapshots(meta.base,local,server,choices||{});
    if(conflicts.length){pending={local,revision:remote.revision};displayConflict(conflicts);return}
    // Before explicitly resolving a conflict, preserve both complete versions.
    if(choices)storage.setItem(CONFLICT_BACKUP,JSON.stringify({at:new Date().toISOString(),local,cloud:server}));
    clearConflict();
    const incoming=!same(snapshot,local);
    if(incoming&&(!force&&!canAutoApply())){pending={local,revision:remote.revision};$('syncApply').hidden=false;status('다른 기기의 변경사항이 도착했어요.');retrySoon();return}
    if(otherTab||!same(capture(storage),local)){status('수정 중 · 다음 동기화를 기다립니다.');return}
    let result=remote;
    if(!same(snapshot,server)){
      result=accountCheck(await api('sync',{account,baseRevision:remote.revision,snapshot}),account);
      if(leaving)return;
      if(result.retry){status('다른 기기가 먼저 저장했어요. 다시 확인합니다.');retrySoon();return}
    }
    const next={enabled:true,account,revision:result.revision,base:snapshot};
    if(incoming){
      // Never overwrite a change made while the request was in flight.
      if(otherTab||!same(capture(storage),local)){status('수정 중 · 다음 동기화에서 다시 확인합니다.');return}
      if(!force&&!canAutoApply()){status('다른 기기의 변경사항이 도착했어요.');$('syncApply').hidden=false;retrySoon();return}
      apply(snapshot,next);
    }else{setMeta(next);$('syncApply').hidden=true;pending=null;status('동기화 완료 · '+new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'}))}
  }catch(e){status(e.message||'동기화 일시 중지 · 기기 데이터 유지',true)}finally{busy=false}
}
async function start(){
  if(leaving||otherTab||busy)return;
  try{
    if(metaUnreadable)throw Error('기기 연결 정보가 손상되어 데이터 보호를 위해 자동 연결을 중단했어요.');
    const initial=automaticMeta(ACCOUNT,meta);
    // Before the first connection, preserve the exact existing browser data.
    if(!meta && !storage.getItem(INITIAL_BACKUP)){
      capture(storage); // validates local data; never proceed on malformed records
      const values=rawValues();
      if(Object.values(values).some(v=>v!==null))
        storage.setItem(INITIAL_BACKUP,JSON.stringify({at:new Date().toISOString(),values}));
    }
    if(!same(meta,initial))setMeta(initial);
    status('자동 동기화 연결 중');
    renderControls();
    await round();
  }catch(e){status(e.message||'자동 연결 실패 · 기기 데이터 유지',true);renderControls()}
}
function renderControls(){$('syncNow').hidden=false}
function download(){
  try{
    const values=rawValues();
    const read=k=>{try{return JSON.parse(storage.getItem(k)||'null')}catch{return null}};
    const blob=new Blob([JSON.stringify({format:'planner-sync-checkpoint-v1',values,initial:read(INITIAL_BACKUP),beforeApply:read(BACKUP),beforeConflict:read(CONFLICT_BACKUP)},null,2)],{type:'application/json'});
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='planner-sync-checkpoint.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  }catch(e){status('백업 파일을 만들지 못했어요.')}
}
function mount(){
  const sheet=$('settingsSheet');if(!sheet)return;
  if(!document.body.hasAttribute('data-planner-ready')){setTimeout(mount,100);return;}
  const d=document.createElement('details');d.className='settings-details';
  d.innerHTML='<summary>기기 간 동기화 <span aria-hidden="true">⌄</span></summary><div class="sync-panel"><p id="syncStatus" role="status">자동 연결 확인 중</p><div class="sync-actions"><button id="syncNow" type="button">지금 동기화</button><button id="syncApply" type="button" hidden>변경사항 적용</button></div><div id="syncConflicts"></div><button id="syncResolve" type="button" hidden>선택한 내용 적용</button><button id="syncBackup" type="button">안전 백업 저장</button><p>Google 로그인 시 자동 동기화 · 알림 권한은 기기별로 유지됩니다.</p></div>';
  sheet.append(d);
  const accounts=document.createElement('div');
  accounts.className='dc-account-actions';
  accounts.style.cssText='display:grid;gap:8px;padding-top:12px;border-top:1px solid #e8e8e8;text-align:center';
  const accountStatus=document.createElement('p');accountStatus.setAttribute('role','status');
  accountStatus.style.cssText='font-size:12px;color:#666;margin:0;';accountStatus.hidden=true;
  const actions=[];
  function accountAction(path,label,primary){
    const form=document.createElement('form');form.method='POST';form.action=path;
    const btn=document.createElement('button');btn.type='submit';btn.textContent=label;
    btn.style.cssText=primary?'width:100%;padding:10px;border:1px solid #e2e2e2;border-radius:12px;font-size:13px;background:transparent':'padding:6px;background:none;border:0;font-size:12px;color:#666;text-decoration:underline;text-underline-offset:3px';
    form.append(btn);accounts.append(form);actions.push(btn);
    form.addEventListener('submit',async e=>{
      e.preventDefault();if(leaving)return;
      if(!confirm(primary?'로그아웃할까요? 기존 일정과 계정별 기기 데이터는 유지됩니다.':'다른 Google 계정을 선택할까요? 기존 계정의 일정은 그대로 유지됩니다.'))return;
      leaving=true;clearTimeout(retryTimer);actions.forEach(b=>b.disabled=true);
      accountStatus.hidden=false;accountStatus.textContent='계정 연결을 정리하고 있어요.';
      // A pending sync must finish before switching the shared session cookie.
      const deadline=Date.now()+10000;
      while(busy&&Date.now()<deadline)await new Promise(r=>setTimeout(r,100));
      if(busy){leaving=false;actions.forEach(b=>b.disabled=false);accountStatus.textContent='동기화가 진행 중이에요. 잠시 후 다시 눌러주세요.';return;}
      // Native same-origin POST retains the existing strict server Origin check.
      HTMLFormElement.prototype.submit.call(form);
    });
  }
  accountAction('/api/auth/logout','로그아웃',true);
  accountAction('/api/auth/login','새 계정 만들기 · 다른 Google 계정 사용',false);
  accounts.append(accountStatus);sheet.append(accounts);
  // A cached page from a different login cannot submit data to the new account.
  window.addEventListener('pageshow',async e=>{
    if(!e.persisted)return;
    leaving=false;actions.forEach(b=>b.disabled=false);accountStatus.hidden=true;
    try{const r=await fetch('/api/session',{credentials:'same-origin',cache:'no-store'});
      if(r.status===401||(r.ok&&(await r.json()).account!==ACCOUNT))location.replace('/');
    }catch{/* offline; account-scoped local data stays intact */}
  });
  const settingsButton=$('btnBriefing');
  if(settingsButton){const dot=document.createElement('span');dot.id='syncAttention';dot.hidden=true;dot.setAttribute('aria-hidden','true');dot.style.cssText='display:inline-block;width:6px;height:6px;background:#b87937;border-radius:50%;margin-left:4px;vertical-align:middle';settingsButton.append(dot);const style=document.createElement('style');style.textContent='#syncAttention[hidden]{display:none!important}';document.head.append(style)}
  $('syncNow').onclick=()=>meta?.enabled?round({force:true}):start();
  $('syncApply').onclick=()=>round({force:true});
  $('syncResolve').onclick=()=>{const choices=Object.fromEntries([...$('syncConflicts').querySelectorAll('select')].map(e=>[e.dataset.conflict,e.value]));if(!conflict||conflict.some(c=>!choices[c.id])){status('모든 충돌 항목을 선택해주세요.');return}round({force:true,choices,expected:pending})};
  $('syncBackup').onclick=download;
  for(const e of ['pointerdown','keydown','input','touchstart'])document.addEventListener(e,()=>{lastInput=Date.now()},{passive:true});
  window.addEventListener('storage',e=>{if(e.key===prefix+META||Object.values(KEYS).some(k=>e.key===prefix+k)){otherTab=true;status('다른 탭의 변경을 감지했어요. 이 탭을 새로고침해 주세요.',true);}});
  const tick=()=>meta?.enabled?round():start();
  window.addEventListener('online',tick);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')tick()});
  window.addEventListener('focus',tick);
  renderControls();start();
  setInterval(tick,30000);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
