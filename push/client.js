// Inserted inside init() for the authenticated planner only.
const dcAccount=document.querySelector('meta[name="dc-account"]').content;
const dcStatus=t=>{notifStatus.textContent=t};
const dcTest=document.getElementById('dcTestPush');
const dcDeviceKey='dc-reminder-device-'+dcAccount;
const dcOwner='dc-reminder-owner-v1';
const dcCache=()=>caches.open('dc-reminders-v1');
const dcList='/app/reminder-list';
let dcSub,dcReady=false,dcTestAt=0,dcChain=Promise.resolve(),dcStopped=false,dcRetry;
const dcIos=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const dcInstall=dcIos&&!navigator.standalone&&!matchMedia('(display-mode: standalone)').matches;
const dcSupport='serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && 'caches' in window;
function dcEntries(){
  const entries=[],now=Date.now();
  const add=(at,make)=>{if(at>now)entries.push({at,...make()})};
  const [h,m]=alertPrefs.briefingTime.split(':').map(Number);
  for(const day of days){
    if(!/^\d{4}-\d\d-\d\d$/.test(day.id))continue;
    if(alertPrefs.briefing)add(parseIsoLocal(day.id).setHours(h,m,0,0),()=>briefingNotification(day));
    if(alertPrefs.schedule)for(const item of day.items){
      const at=parseIsoLocal(day.id).setMinutes(Math.round(item.s*60));
      for(const n of alertPrefs.advance?[alertPrefs.advance,0]:[0])
        add(at-n*60000,()=>eventNotification(day,item,n));
    }
  }
  add(dcTestAt,()=>({title:'daycirclet',body:'테스트 알림이 도착했어요.'}));
  return entries.sort((a,b)=>a.at-b.at);
}
async function dcApi(action,fields={}){
  let device=localStorage.getItem(dcDeviceKey);
  if(!device){device=crypto.randomUUID();localStorage.setItem(dcDeviceKey,device)}
  const r=await fetch('/api/reminders',{method:'POST',keepalive:action!=='key'&&(!fields.times||fields.times.length<4000),
    headers:{'Content-Type':'application/json'},cache:'no-store',signal:AbortSignal.timeout(12000),
    body:JSON.stringify({action,account:dcAccount,device,...fields})});
  if(!r.ok)throw Error('reminder '+r.status);
  return r.json();
}
async function dcStop(){
  dcReady=false;dcTest.hidden=true;clearTimeout(dcRetry);
  if(localStorage.getItem(dcOwner)===dcAccount){
    localStorage.removeItem(dcOwner);
    await (await dcCache()).delete(dcList);
    const reg=await navigator.serviceWorker.getRegistration('/app/');
    const sub=await reg?.pushManager.getSubscription();
    if(sub)await sub.unsubscribe();
  }
  dcSub=null;
  if(localStorage.getItem(dcDeviceKey))await dcApi('stop');
}
async function dcUpdate(){
  if(dcStopped)return;
  if(!notifEnabled)return dcStop();
  if(!canNotify())throw Error('permission');
  if(!dcSub){
    const {key}=await dcApi('key');
    const applicationServerKey=Uint8Array.from(atob(key.replace(/-/g,'+').replace(/_/g,'/')+'='),c=>c.charCodeAt(0));
    await navigator.serviceWorker.register('/app/sw.js',{scope:'/app/',updateViaCache:'none'});
    const reg=await navigator.serviceWorker.ready;
    let sub=await reg.pushManager.getSubscription();
    const owner=localStorage.getItem(dcOwner);
    if(sub && (owner!==dcAccount|| (sub.options?.applicationServerKey && !applicationServerKey.every((b,i)=>b===new Uint8Array(sub.options.applicationServerKey)[i])))){
      await sub.unsubscribe();sub=null;
    }
    dcSub=sub||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey});
    localStorage.setItem(dcOwner,dcAccount);
  }
  if(localStorage.getItem(dcOwner)!==dcAccount)return;
  const entries=dcEntries(),endpoint=dcSub.endpoint;
  const times=[...new Set(entries.map(x=>x.at))];
  if(times.length>6000)throw Error('limit');
  await (await dcCache()).put(dcList,new Response(JSON.stringify({entries,endpoint})));
  const result=await dcApi('set',{times,endpoint});
  dcReady=true;dcTest.hidden=false;
  dcStatus(dcTestAt>Date.now()?'테스트 예약 완료 · 앱을 닫고 화면을 잠가 보세요.':
    result.count?'앱을 닫아도 알림을 받아요. 다음 알림 · '+new Date(times[0]).toLocaleString('ko-KR',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):
    '앱을 닫아도 알림을 받아요. 예약된 알림이 없어요.');
}
function dcRefresh(){
  clearTimeout(dcRetry);
  dcChain=dcChain.then(dcUpdate).catch(e=>{
    dcReady=false;dcSub=null;dcTest.hidden=true;
    if(dcStopped)return;
    dcStatus(!notifEnabled?'알림 해제를 확인할 수 없어요. 네트워크를 확인해 주세요.':
      e.message==='limit'?'예약 시각이 6,000개를 넘었어요. 기존 예약을 확인해 주세요.':
      '알림 예약을 확인하지 못했어요. 연결 후 다시 시도해요.');
    if(notifEnabled&&navigator.onLine&&e.message!=='limit')dcRetry=setTimeout(dcRefresh,60000);
  });
  return dcChain;
}
dcTest.onclick=async()=>{
  dcTest.disabled=true;dcTestAt=Date.now()+30000;
  await dcRefresh();dcTest.disabled=false;
};
window.dcLeave=async()=>{dcStopped=true;clearTimeout(dcRetry);await dcChain;await dcStop()};
window.dcChange=()=>{if(notifEnabled&&!dcStopped&&dcSupport&&!dcInstall)dcRefresh()};
window.addEventListener('online',window.dcChange);
window.addEventListener('storage',e=>{
  if((e.key===dcOwner&&e.newValue!==dcAccount)||e.key===STORAGE_KEY){
    dcStopped=true;clearTimeout(dcRetry);
  }
});
if(dcSupport && localStorage.getItem(dcOwner) && localStorage.getItem(dcOwner)!==dcAccount && !notifEnabled){
  dcChain=dcChain.then(async()=>{
    const reg=await navigator.serviceWorker.getRegistration('/app/');
    const old=await reg?.pushManager.getSubscription();
    if(localStorage.getItem(dcOwner)!==dcAccount){
      localStorage.removeItem(dcOwner);
      await (await dcCache()).delete(dcList);
      if(old)await old.unsubscribe();
    }
  }).catch(()=>dcStatus('이전 계정의 알림 해제를 확인해 주세요.'));
}
if(dcInstall)dcStatus('Safari 공유 → 홈 화면에 추가한 뒤 홈 화면에서 열고 알림을 켜 주세요.');
else if(!dcSupport)dcStatus('이 브라우저에서는 앱을 닫으면 알림을 받을 수 없어요.');
else if(notifEnabled)dcRefresh();
else if(Notification.permission!=='denied')dcStatus('알림을 켜면 화면이 잠겨 있어도 받을 수 있어요.');
notifBtn.addEventListener('click',async()=>{
  if(dcInstall||!dcSupport)return;
  if(dcStopped){dcStatus('다른 탭의 변경을 반영하려면 앱을 다시 열어 주세요.');return}
  notifBtn.disabled=true;
  try{
    if(notifEnabled){
      setNotificationPref(false);dcTestAt=0;
      dcStatus('알림을 껐어요.');await dcRefresh();
    }else{
      if(Notification.permission==='default')await Notification.requestPermission();
      if(!canNotify()){dcStatus('기기 설정에서 daycirclet 알림을 허용해 주세요.');return}
      setNotificationPref(true);dcStatus('기기 알림을 연결하고 있어요…');await dcRefresh();
    }
  }catch{dcStatus('기기에서 알림 권한을 확인해 주세요.')}
  finally{notifBtn.disabled=false}
});
