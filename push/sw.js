// No fetch handler. Planner pages and session data are never cached here.
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>e.waitUntil((async()=>{
  const now=Date.now();
  let due=[];
  try{
    const cache=await caches.open('dc-reminders-v1');
    const record=await (await cache.match('/app/reminder-list'))?.json();
    const sub=await self.registration.pushManager.getSubscription();
    if(sub && record?.endpoint===sub.endpoint){
      due=record.entries.filter(x=>x.at<=now+3000 && x.at>=now-180000);
      if(due.length){
        const latest=Math.max(...due.map(x=>x.at));
        due=due.filter(x=>x.at===latest);
      }
    }
  }catch{}
  const first=due[0];
  await self.registration.showNotification(due.length>1?'daycirclet · 알림 '+due.length+'개':first?.title||'daycirclet',{
    body:due.length>1?due.map(x=>x.title).join(' · '):first?.body||'플래너에서 일정을 확인해 주세요.',
    icon:'/landing/icon.png',tag:'dc-'+(first?.at||Math.floor(now/60000)),renotify:false
  });
})()));
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  e.waitUntil((async()=>{
    const tabs=await self.clients.matchAll({type:'window'});
    const tab=tabs.find(c=>new URL(c.url).pathname==='/app/');
    return tab?tab.focus():self.clients.openWindow('/app/');
  })());
});
