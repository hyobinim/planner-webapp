// Pure, deterministic snapshot and conflict helpers. No network or storage.
export const KEYS = Object.freeze({
  days: 'planner_universal_v2',
  categories: 'planner_universal_cats_v3',
  templates: 'planner_universal_presets_v1',
  routines: 'planner_universal_routines_v1',
  spCats: 'planner_universal_sp_cats_v1',
  tokenStats: 'planner_universal_cat_learner_v1',
  bulkOverrides: 'planner_universal_bulk_ov_v1',
  alertOptions: 'planner_alert_options_v1',
  animation: 'planner_animation_v1'
});
const FIELDS = Object.keys(KEYS).filter(k=>k!=='days');
const isObj = x=>x!==null && typeof x==='object' && !Array.isArray(x);
const clone = x=>x===undefined?undefined:JSON.parse(JSON.stringify(x));
const sorted = x=>Array.isArray(x)?x.map(sorted):isObj(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,sorted(x[k])])):x;
export const same = (a,b)=>JSON.stringify(sorted(a))===JSON.stringify(sorted(b));
const isDay = x=>isObj(x)&&typeof x.id==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x.id)&&Array.isArray(x.items)&&Array.isArray(x.studyPlan??[]);
export const meaningful = d=>Boolean(d.items?.length||d.studyPlan?.length||d.special||String(d.meal||'').trim()||String(d.note||'').trim()||String(d.outfit||'').trim());
export function validateSnapshot(s){
  if(!isObj(s)||s.schema!==1||!isObj(s.days)||!isObj(s.settings))throw Error('Invalid snapshot');
  for(const [id,d] of Object.entries(s.days))if(!isDay(d)||d.id!==id)throw Error('Invalid day');
  for(const [k,v] of Object.entries(s.settings)){
    if(!FIELDS.includes(k))throw Error('Unknown setting');
    if(['categories','tokenStats','bulkOverrides','alertOptions'].includes(k)&&!isObj(v))throw Error('Invalid map');
    if(['templates','routines','spCats'].includes(k)&&!Array.isArray(v))throw Error('Invalid list');
    if(k==='animation'&&typeof v!=='boolean')throw Error('Invalid animation');
  }
  return s;
}
export function capture(storage){
  const snap={schema:1,days:{},settings:{}};
  for(const [name,key] of Object.entries(KEYS)){
    const raw=storage.getItem(key);
    if(raw===null)continue;
    let data;try{data=JSON.parse(raw)}catch{throw Error('Unreadable local '+name)}
    if(name==='days'){
      if(!Array.isArray(data))throw Error('Invalid local days');
      for(const d of data){if(!isDay(d))throw Error('Invalid local day');if(meaningful(d))snap.days[d.id]=d}
    }else snap.settings[name]=data;
  }
  return validateSnapshot(snap);
}
export const EMPTY={schema:1,days:{},settings:{}};
// Three-way merge by day and setting. Deletion is also a change.
// Conflicting whole-day edits are never automatically combined or overwritten.
export function mergeSnapshots(base,local,remote,choices={}){
  [base,local,remote].forEach(validateSnapshot);
  const result={schema:1,days:{},settings:{}},conflicts=[];
  for(const area of ['days','settings']){
    const keys=new Set([...Object.keys(base[area]),...Object.keys(local[area]),...Object.keys(remote[area])]);
    for(const key of [...keys].sort()){
      const b=base[area][key],l=local[area][key],r=remote[area][key];let value;
      if(same(l,r)) value=l;
      else if(same(l,b))value=r;
      else if(same(r,b))value=l;
      else{
        const id=area+':'+key;
        if(choices[id]==='local')value=l;
        else if(choices[id]==='remote')value=r;
        else{conflicts.push({id,area,key,local:clone(l),remote:clone(r)});continue;}
      }
      if(value!==undefined)result[area][key]=clone(value);
    }
  }
  return {snapshot:result,conflicts};
}
// On applying cloud state, preserve local empty navigation dates and active day.
// Only synchronized keys are touched; permissions and alert delivery dedupe stay device-local.
export function storageUpdates(storage,snap){
  validateSnapshot(snap);
  const raw=storage.getItem(KEYS.days);
  const old=raw===null?[]:JSON.parse(raw);
  const days=new Map(old.filter(isDay).filter(d=>!meaningful(d)).map(d=>[d.id,d]));
  for(const [id,d] of Object.entries(snap.days))days.set(id,d);
  // Retain a blank record for any deleted day so navigating dates remains possible.
  for(const d of old.filter(isDay))if(!days.has(d.id))days.set(d.id,{id:d.id,label:d.label,items:[],studyPlan:[],meal:'',outfit:'',note:'',special:false});
  const updates={[KEYS.days]:JSON.stringify([...days.values()].sort((a,b)=>a.id.localeCompare(b.id)))};
  for(const name of FIELDS)updates[KEYS[name]]=Object.hasOwn(snap.settings,name)?JSON.stringify(snap.settings[name]):null;
  return updates;
}

// A new device has no common ancestor. Never infer cloud deletions from an empty device.
export function automaticMeta(account, previous){
  if(typeof account!=='string'||!account)throw Error('계정 확인 필요');
  if(previous===null||previous===undefined)return {enabled:true,account,revision:0,base:clone(EMPTY)};
  if(previous.account!==account||!Number.isSafeInteger(previous.revision)||previous.revision<0)throw Error('동기화 연결 정보 확인 필요');
  validateSnapshot(previous.base);
  return {...previous,enabled:true};
}
// Missing storage is not a deletion. Explicit app deletions persist an empty value instead.
export function assertLocalContinuity(storage,base){
  if(Object.keys(base.days).length&&storage.getItem(KEYS.days)===null)throw Error('기기 일정 저장소를 찾을 수 없어요. 클라우드 데이터 보호를 위해 동기화를 멈췄어요.');
  for(const name of Object.keys(base.settings)){
    if(storage.getItem(KEYS[name])===null)throw Error('기기 설정 저장소를 찾을 수 없어요. 클라우드 데이터 보호를 위해 동기화를 멈췄어요.');
  }
}
