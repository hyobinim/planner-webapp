import {reminders} from './add-reminders.mjs';
import {readFile,mkdir,writeFile,copyFile,cp,rm} from 'node:fs/promises';
import {landing} from '../landing/render.mjs';
import {patchPublicUi} from './public-ui-fixes.mjs';
const original=patchPublicUi(await readFile('index.html','utf8'));
const seed=await readFile('demo/seed.js','utf8');
const brand=html=>html.replace('<title>PLANNER</title>','<title>daycirclet</title>').replace('>PLANNER</h1>','>daycirclet</h1>');
// A small, independent help link leaves the three existing navigation buttons unchanged.
const guideLink='<a id="dc-guide-link" href="/guide/" target="_blank" rel="noopener">사용법</a>';
const guideStyle='<style>#dc-guide-link{position:fixed;z-index:30;left:50%;transform:translateX(-50%);bottom:env(safe-area-inset-bottom,0px);height:28px;min-width:56px;display:flex;align-items:center;justify-content:center;color:#687069;background:#ffffffd9;border-radius:12px;font-size:12px;font-weight:500;text-decoration:none}#dc-guide-link:focus-visible{outline:2px solid #5d6a64;outline-offset:2px}#bottomNav{bottom:max(39px,calc(env(safe-area-inset-bottom,0px) + 30px))!important}main{padding-bottom:max(140px,calc(env(safe-area-inset-bottom,0px) + 133px))!important}</style>';
const withGuide=html=>{
 if(!html.includes('</nav>')||!html.includes('</head>'))throw Error('Guide attachment points missing');
 return html.replace('</nav>','</nav>'+guideLink).replace('</head>',guideStyle+'</head>');
};
const scope=(html,prefix)=>html.replace(/(['"])(planner_[A-Za-z0-9_]+)\1/g,(_,q,k)=>q+prefix+k+q);
await rm('dist-public',{recursive:true,force:true});
for(const dir of ['app','blank','demo','sync','landing','a','b','d','showcase','landing/films'])await mkdir('dist-public/'+dir,{recursive:true});
const icon=original.match(/const PLANNER_NOTIFICATION_ICON = "data:image\/png;base64,([A-Za-z0-9+/=]+)"/);
if(!icon)throw Error('Original planner icon missing');
await writeFile('dist-public/landing/icon.png',Buffer.from(icon[1],'base64'));
await copyFile('landing/icon-512.png','dist-public/landing/icon-512.png');
await writeFile('dist-public/manifest.webmanifest',JSON.stringify({id:'/',name:'daycirclet',short_name:'daycirclet',lang:'ko',start_url:'/?launch=app',scope:'/',display:'standalone',background_color:'#ffffff',theme_color:'#ffffff',icons:[{src:'/landing/icon.png',sizes:'192x192',type:'image/png',purpose:'any'},{src:'/landing/icon-512.png',sizes:'512x512',type:'image/png',purpose:'any'}]}));
const installHead='<link rel="manifest" href="/manifest.webmanifest"><link rel="apple-touch-icon" href="/landing/icon.png"><meta name="theme-color" content="#ffffff"><meta name="apple-mobile-web-app-capable" content="yes">';
const src=await readFile('scripts/build-sync.mjs','utf8');
const css=src.match(/const css='([^']+)'/)[1];
let app=scope(brand(withGuide(original)),'dc_DC_ACCOUNT_PLACEHOLDER_').replace(/<head[^>]*>/i,m=>m+installHead+'<meta name="dc-account" content="DC_ACCOUNT_PLACEHOLDER">');
app=app.replace('</body>',css+'<script type="module" src="/sync/public-client.mjs?v=account-3"></script></body>');
app=await reminders(app);
await copyFile('push/sw.js','dist-public/app/sw.js');
await writeFile('dist-public/app/index.html',app);
for(const mode of ['blank','demo']){
 let html=scope(brand(withGuide(original)),'planner_'+mode+'_');
 if(mode==='demo')html=html.replace(/<head[^>]*>/i,m=>m+'<script>'+seed+'</script>');
 await writeFile('dist-public/'+mode+'/index.html',html);
}
// Dedicated, memory-only marketing demo: no real localStorage, session or external sync.
const memory=await readFile('landing/showcase-storage.js','utf8');
const showcase=scope(brand(original),'planner_showcase_').replace(/<head[^>]*>/i,m=>m+'<script>'+memory+'</script><script>'+seed.replaceAll('planner_demo_','planner_showcase_')+'</script><script>if(["template","bulk"].includes(new URLSearchParams(location.search).get("scene"))){const k="planner_showcase_planner_universal_v2",d=JSON.parse(localStorage.getItem(k)||"[]");if(d[3]){d[3].items=[];d[3].studyPlan=[];localStorage.setItem(k,JSON.stringify(d))}}</script>').replace('</body>','<script src="/landing/showcase-runner.js?v=12"></script></body>');
await writeFile('dist-public/showcase/index.html',showcase);
await copyFile('sync/model.mjs','dist-public/sync/model.mjs');
const sync=await readFile('sync/public-client.mjs','utf8');
if(!sync.includes('HTMLFormElement.prototype.submit.call(form);'))throw Error('Logout hook missing');
await writeFile('dist-public/sync/public-client.mjs',sync.replace('HTMLFormElement.prototype.submit.call(form);','try{await window.dcLeave?.()}catch{} HTMLFormElement.prototype.submit.call(form);'));
await writeFile('dist-public/index.html',`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>daycirclet</title><link rel="icon" type="image/png" href="/landing/icon.png"><link rel="apple-touch-icon" href="/landing/icon.png"><link rel="manifest" href="/manifest.webmanifest"><meta name="apple-mobile-web-app-title" content="daycirclet"><meta name="theme-color" content="#ffffff"><style>*{box-sizing:border-box}body{margin:0;background:#fff;color:#242822;font:16px -apple-system,BlinkMacSystemFont,sans-serif;min-height:100svh;display:grid;place-items:center;padding:24px}main{width:min(100%,390px);display:grid;gap:12px;text-align:center}h1{margin:5px 0;font-size:40px;letter-spacing:-2px}p{color:#72766f;line-height:1.5;margin:3px 0 18px}.mark{width:100px;height:100px;margin:auto;border-radius:50%;background:conic-gradient(#c7dfe1 0 60deg,#f7e2b9 60deg 120deg,#c9dabb 120deg 180deg,#f1c6d5 180deg 240deg,#b9c9e5 240deg 300deg,#d8ccbf 300deg);display:grid;place-items:center}.mark:after{content:'24';background:#fff;border-radius:50%;width:58px;height:58px;display:grid;place-items:center;font-weight:700}button,a{display:block;width:100%;padding:15px;border:1px solid #e3e5df;border-radius:16px;font:inherit;font-weight:600;text-decoration:none;color:inherit;background:white;cursor:pointer}button{background:#263029;color:#fff}small{color:#747870;line-height:1.5}.mark{object-fit:contain;background:transparent;border-radius:22%}.mark:after{content:none}#error{color:#953c3c}.account-entry{display:grid;gap:6px}.account-switch button{background:none;color:#62665f;border:0;padding:5px;font-size:12px;font-weight:400;text-decoration:underline;text-underline-offset:3px}</style></head><body><main><img class="mark" src="/landing/icon.png" alt=""><h1>daycirclet</h1><p>Your whole day, in one circle.</p><div id="error" hidden>로그인에 실패했어요. 다시 시도해 주세요.</div><!--DC_CTA--><a href="/blank/">빈 플래너 체험</a><a href="/demo/">예시 일정 체험</a><a href="/guide/" style="padding:8px;border:0;font-size:12px;color:#687069;font-weight:500">사용법</a><small>Google로 로그인하면 일정이 자동 동기화됩니다. 체험은 개인 계정과 분리됩니다.</small></main><script>if(['failed','required'].includes(new URLSearchParams(location.search).get('auth')))document.getElementById('error').hidden=false;</script></body></html>`);

for(const theme of ['a','b','d'])await writeFile('dist-public/'+theme+'/index.html',landing(theme));
for(const asset of ['theme.css','motion.js','showcase-runner.js','showcase-player.js','neon-orbit.webp','product-tablet.webp','product-phone.webp','product-analysis.webp','product-desktop.webp'])await copyFile('landing/'+asset,'dist-public/landing/'+asset);

for(const scene of ['clock','bulk','meta','ai','linked','center','deletion','scheduleDelete','todo','template','repeat','calendar','category','alerts','insights','settings'])for(const ext of ['mp4','webp'])await copyFile('landing/films/'+scene+'.'+ext,'dist-public/landing/films/'+scene+'.'+ext);

// Approved static product guide; copy intact, including theme assets and isolated guest apps.
await cp('site','dist-public/guide',{recursive:true});
