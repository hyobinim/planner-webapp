import {readFile} from 'node:fs/promises';
export async function reminders(app){
  const client=await readFile('push/client.js','utf8');
  const start=app.indexOf("      notifBtn.addEventListener('click'");
  const end=app.indexOf("      document.getElementById('notifPreviewIcon')",start);
  if(start<0||end<0)throw Error('Missing notification controls');
  app=app.slice(0,start)+client+app.slice(end);
  for(const [a,b] of [
    ['function saveState() {','function saveState() { queueMicrotask(()=>window.dcChange?.());'],
    ['function saveAlertOptions() {','function saveAlertOptions() { queueMicrotask(()=>window.dcChange?.());'],
    ['function checkScheduledAlerts(){','function checkScheduledAlerts(){ if(dcReady||dcStopped)return;'],
    ['<div class="alert-preview-buttons">','<button hidden type="button" class="settings-text-button" id="dcTestPush" style="min-height:44px;width:100%;background:#f1eefb;color:#534683;border-radius:12px;margin-top:8px">30초 뒤 테스트 알림 받기</button><div class="alert-preview-buttons">'],
    ['<p class="settings-caption">시스템 알림</p>','<p class="settings-caption">잠금 화면 및 앱 종료 후 알림</p>'],
    ["try {new Notification(title,", "if(dcReady){navigator.serviceWorker.ready.then(r=>r.showNotification(title,{body,icon:'/landing/icon.png'}));return true} try {new Notification(title,"]
  ]){
    if(!app.includes(a))throw Error('Missing hook '+a);
    app=app.replace(a,()=>b);
  }
  return app;
}
