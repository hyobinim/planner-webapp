import {capture,mergeSnapshots,storageUpdates,same,EMPTY,validateSnapshot,KEYS} from './model.mjs';
const ACCOUNT=document.querySelector('meta[name="dc-account"]')?.content;
if(!/^[a-f0-9]{64}$/.test(ACCOUNT||''))throw Error('Invalid account namespace');
const prefix='dc_'+ACCOUNT+'_';
const storage={getItem:k=>window.localStorage.getItem(prefix+k),setItem:(k,v)=>window.localStorage.setItem(prefix+k,v),removeItem:k=>window.localStorage.removeItem(prefix+k)};
const META='planner_sync_meta_v1', BACKUP='planner_sync_checkpoint_v1';
const $=id=>document.getElementById(id);
let meta=null, otherTab=false, busy=false, pending=null, conflict=null, lastInput=Date.now();
try{meta=JSON.parse(storage.getItem(META)||'null')}catch{}
const label={categories:'카테고리',templates:'템플릿',routines:'루틴',spCats:'할 일 분류',tokenStats:'분류 학습',bulkOverrides:'분류 규칙',alertOptions:'알림 설정',animation:'애니메이션'};
function status(s){$('syncStatus').textContent=s}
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
  status('동시 수정 발견 · 선택할 때까지 자동 저장을 멈춥니다.');
}
function clearConflict(){conflict=null;$('syncConflicts').replaceChildren();$('syncResolve').hidden=true}
async function round({force=false,choices=null,expected=null}={}){
  if(otherTab||busy||!meta?.enabled)return;
  if(!navigator.onLine){status('오프라인 · 이 기기에 저장 중');return}
  if(conflict&&!choices)return;
  if(!force&&document.visibilityState!=='visible')return;
  busy=true;
  try{
    const local=capture(storage), account=meta.account;
    const remote=accountCheck(await api('sync'),account);
    if(!remote.snapshot&&meta.revision!==0)throw Error('클라우드 데이터가 없어졌어요. 자동 복원을 중단합니다.');
    if(expected&&(!same(local,expected.local)||remote.revision!==expected.revision)){clearConflict();status('데이터가 다시 변경되어 비교를 갱신합니다.');return}
    const server=remote.snapshot||EMPTY;
    const {snapshot,conflicts}=mergeSnapshots(meta.base,local,server,choices||{});
    if(conflicts.length){pending={local,revision:remote.revision};displayConflict(conflicts);return}
    clearConflict();
    const incoming=!same(snapshot,local);
    if(incoming&&(!force&&!canAutoApply())){pending={local,revision:remote.revision};$('syncApply').hidden=false;status('다른 기기의 변경사항이 도착했어요.');return}
    if(otherTab||!same(capture(storage),local)){status('수정 중 · 다음 동기화를 기다립니다.');return}
    let result=remote;
    if(!same(snapshot,server)||remote.revision===0){
      result=accountCheck(await api('sync',{account,baseRevision:remote.revision,snapshot}),account);
      if(result.retry){status('다른 기기가 먼저 저장했어요. 다시 확인합니다.');return}
    }
    const next={enabled:true,account,revision:result.revision,base:snapshot};
    if(incoming){
      // Never overwrite a change made while the request was in flight.
      if(otherTab||!same(capture(storage),local)){status('수정 중 · 다음 동기화에서 다시 확인합니다.');return}
      if(!force&&!canAutoApply()){status('다른 기기의 변경사항이 도착했어요.');$('syncApply').hidden=false;return}
      apply(snapshot,next);
    }else{setMeta(next);$('syncApply').hidden=true;pending=null;status('동기화 완료 · '+new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'}))}
  }catch(e){status(e.message||'동기화 일시 중지 · 기기 데이터 유지')}finally{busy=false}
}
async function start(){
  if(otherTab||busy)return;busy=true;
  try{
    const local=capture(storage),session=await api('session'),account=session.account;
    if(account!==ACCOUNT)throw Error('로그인 정보를 확인할 수 없습니다.');
    if(meta?.account&&meta.account!==account)throw Error('이 브라우저는 다른 계정의 데이터와 연결되어 있어요. 다른 브라우저를 사용해주세요.');
    const remote=accountCheck(await api('sync'),account);
    if(meta?.account===account&&meta.base){setMeta({...meta,enabled:true});status('동기화 다시 시작');return}
    const cloud=remote.snapshot||EMPTY;
    if(remote.revision===0){
      if(!confirm('현재 이 기기의 플래너 데이터를 개인 클라우드에 저장할까요?'))return;
      if(otherTab||!same(capture(storage),local))throw Error('데이터가 변경되었습니다. 다시 연결해주세요.');
      const r=accountCheck(await api('sync',{account,baseRevision:0,snapshot:local}),account);
      if(r.retry)throw Error('다른 기기가 먼저 연결했어요. 다시 연결해주세요.');
      setMeta({enabled:true,account,revision:r.revision,base:local});
    }else{
      if(!confirm('이 계정의 기존 클라우드 데이터와 이 기기의 데이터를 비교해 연결할까요? 상충하는 데이터는 직접 선택합니다.'))return;
      // No common ancestor: differing nonempty records require choice instead of overwrite.
      setMeta({enabled:true,account,revision:remote.revision,base:EMPTY});
    }
    status('연결됨 · 동기화를 시작합니다.');
  }catch(e){status(e.message)}finally{busy=false;renderControls();if(meta?.enabled)round()}
}
function renderControls(){$('syncConnect').textContent=meta?.enabled?'동기화 중지':meta?.account?'동기화 다시 시작':'개인 동기화 연결';$('syncNow').hidden=!meta?.enabled}
function download(){
  try{
    const old=storage.getItem(BACKUP),values=old?JSON.parse(old).values:Object.fromEntries(Object.values(KEYS).map(k=>[k,storage.getItem(k)]));
    const blob=new Blob([JSON.stringify({format:'planner-sync-checkpoint-v1',values},null,2)],{type:'application/json'});
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='planner-sync-checkpoint.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  }catch(e){status('백업 파일을 만들지 못했어요.')}
}
function mount(){
  const sheet=$('settingsSheet');if(!sheet)return;
  const d=document.createElement('details');d.className='settings-details';
  d.innerHTML='<summary>기기 간 동기화 <span aria-hidden="true">⌄</span></summary><div class="sync-panel"><p id="syncStatus" role="status">연결되지 않음</p><div class="sync-actions"><button id="syncConnect" type="button"></button><button id="syncNow" type="button" hidden>지금 동기화</button><button id="syncApply" type="button" hidden>변경사항 적용</button></div><div id="syncConflicts"></div><button id="syncResolve" type="button" hidden>선택한 내용 적용</button><button id="syncBackup" type="button">안전 백업 저장</button><p>개인 계정 · 알림 권한은 기기별로 유지됩니다.</p></div>';
  sheet.append(d);
  const logout=document.createElement('form');logout.method='POST';logout.action='/api/auth/logout';
  const btn=document.createElement('button');btn.type='submit';btn.className='w-full rounded-xl border py-2 text-xs';btn.textContent='로그아웃';
  logout.append(btn);sheet.append(logout);
  logout.addEventListener('submit',e=>{if(busy||!confirm('로그아웃할까요? 아직 동기화되지 않은 변경사항은 이 기기의 계정별 저장소에 남습니다.'))e.preventDefault()});
  $('syncConnect').onclick=async()=>{if(busy)return;if(meta?.enabled){setMeta({...meta,enabled:false});clearConflict();$('syncApply').hidden=true;status('동기화 중지 · 로컬 데이터 유지');renderControls()}else await start()};
  $('syncNow').onclick=()=>round({force:true});
  $('syncApply').onclick=()=>round({force:true});
  $('syncResolve').onclick=()=>{const choices=Object.fromEntries([...$('syncConflicts').querySelectorAll('select')].map(e=>[e.dataset.conflict,e.value]));if(!conflict||conflict.some(c=>!choices[c.id])){status('모든 충돌 항목을 선택해주세요.');return}round({force:true,choices,expected:pending})};
  $('syncBackup').onclick=download;
  for(const e of ['pointerdown','keydown','input','touchstart'])document.addEventListener(e,()=>{lastInput=Date.now()},{passive:true});
  window.addEventListener('storage',e=>{if(e.key===prefix+META||Object.values(KEYS).some(k=>e.key===prefix+k)){otherTab=true;status('다른 탭의 변경을 감지했어요. 이 탭을 새로고침해 주세요.');}});
  window.addEventListener('online',()=>round());document.addEventListener('visibilitychange',()=>round());
  renderControls();if(meta?.enabled){status('연결 확인 중');round()}else if(!meta){status('Google 로그인 완료 · 개인 동기화 연결 가능');d.open=true}
  setInterval(()=>round(),30000);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
