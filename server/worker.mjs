import {validateSnapshot} from '../sync/model.mjs';
const MAX_BYTES=800000;
const encoder=new TextEncoder();
const decoder=new TextDecoder();
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
const decodePart=x=>Uint8Array.from(atob(x.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(x.length/4)*4,'=')),x=>x.charCodeAt(0));
const parsePart=x=>JSON.parse(decoder.decode(decodePart(x)));
let cachedKeys;
async function keysFor(issuer){
  if(cachedKeys?.issuer===issuer&&cachedKeys.until>Date.now())return cachedKeys.keys;
  const res=await fetch(issuer+'/cdn-cgi/access/certs',{headers:{accept:'application/json'}});
  if(!res.ok)throw Error('Identity keys not available');
  const data=await res.json();
  if(!Array.isArray(data.keys))throw Error('Invalid keys');
  cachedKeys={issuer,keys:data.keys,until:Date.now()+300000};
  return cachedKeys.keys;
}
// Verify RS256 signature, issuer, audience, expiration and approved email.
// No identity or owner ID is accepted from request JSON, cookies alone or arbitrary headers.
export async function verifyAccess(request,env,getKeys=keysFor){
  if(!env.TEAM_DOMAIN||!env.POLICY_AUD||!env.ALLOWED_EMAILS)throw Error('Access not configured');
  const issuer=new URL(env.TEAM_DOMAIN);
  if(issuer.protocol!=='https:'||!issuer.hostname.endsWith('.cloudflareaccess.com')||issuer.pathname!=='/'||issuer.username||issuer.password||issuer.search||issuer.hash||issuer.port)throw Error('Invalid issuer');
  const parts=(request.headers.get('cf-access-jwt-assertion')||'').split('.');
  if(parts.length!==3||parts.some(p=>!p||!/^[A-Za-z0-9_-]+$/.test(p))||parts.join('.').length>16000)throw Error('Invalid token');
  const [h,p,s]=parts,header=parsePart(h),claims=parsePart(p);
  if(header.alg!=='RS256'||typeof header.kid!=='string')throw Error('Invalid signing method');
  const key=(await getKeys(issuer.origin)).find(k=>k.kid===header.kid&&k.kty==='RSA');
  if(!key)throw Error('Unknown signing key');
  const cryptoKey=await crypto.subtle.importKey('jwk',key,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
  if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',cryptoKey,decodePart(s),encoder.encode(h+'.'+p)))throw Error('Invalid signature');
  const now=Math.floor(Date.now()/1000);
  if(claims.iss!==issuer.origin||!(Array.isArray(claims.aud)?claims.aud:[claims.aud]).includes(env.POLICY_AUD)||typeof claims.exp!=='number'||claims.exp<=now|| (claims.nbf!==undefined&&(typeof claims.nbf!=='number'||claims.nbf>now))||typeof claims.sub!=='string'||!claims.sub||typeof claims.email!=='string')throw Error('Invalid identity claims');
  const email=claims.email.trim().toLowerCase();
  if(!env.ALLOWED_EMAILS.split(',').map(x=>x.trim().toLowerCase()).filter(Boolean).includes(email))throw Error('Access denied');
  const owner=await crypto.subtle.digest('SHA-256',encoder.encode(issuer.origin+'|'+claims.sub));
  return {owner:Array.from(new Uint8Array(owner),x=>x.toString(16).padStart(2,'0')).join('')};
}
async function readRow(db,owner){
  const r=await db.prepare('SELECT revision, payload FROM planner_snapshots WHERE owner = ?').bind(owner).first();
  return r?{revision:r.revision,snapshot:validateSnapshot(JSON.parse(r.payload))}:{revision:0,snapshot:null};
}
export function makeHandler(auth=verifyAccess){
  return async function handle(req,env){
    const url=new URL(req.url);
    if(!url.pathname.startsWith('/api/'))return env.ASSETS?env.ASSETS.fetch(req):new Response('Not found',{status:404});
    if(!['/api/session','/api/sync'].includes(url.pathname))return json({error:'Not found'},404);
    if(!env.DB||!env.TEAM_DOMAIN||!env.POLICY_AUD||!env.ALLOWED_EMAILS)return json({error:'Synchronization not configured'},503);
    let identity;
    try{identity=await auth(req,env)}catch{return json({error:'Authentication required'},401)}
    if(!identity?.owner)return json({error:'Authentication required'},401);
    const owner=identity.owner;
    try{
      if(url.pathname==='/api/session'&&req.method==='GET')return json({connected:true,account:owner});
      if(url.pathname!=='/api/sync')return json({error:'Method not allowed'},405);
      if(req.method==='GET')return json({account:owner,...await readRow(env.DB,owner)});
      if(req.method!=='PUT')return json({error:'Method not allowed'},405);
      if(req.headers.get('origin')!==url.origin||!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||''))return json({error:'Forbidden origin or content type'},403);
      const declared=Number(req.headers.get('content-length')||0);
      if(declared>MAX_BYTES)return json({error:'Snapshot too large'},413);
      // Stream limit; do not buffer unbounded request bodies.
      const reader=req.body?.getReader();if(!reader)return json({error:'Invalid body'},400);
      let length=0;const chunks=[];
      while(true){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>MAX_BYTES){await reader.cancel();return json({error:'Snapshot too large'},413)}chunks.push(value)}
      const bytes=new Uint8Array(length);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length}
      let body;try{body=JSON.parse(decoder.decode(bytes));validateSnapshot(body.snapshot);if(!Number.isSafeInteger(body.baseRevision)||body.baseRevision<0)throw Error()}catch{return json({error:'Invalid snapshot'},400)}
      if(body.account!==owner)return json({error:'Account changed'},403);
      const payload=JSON.stringify(body.snapshot),base=body.baseRevision;
      const statement=base===0
        ? env.DB.prepare('INSERT INTO planner_snapshots(owner, revision, payload) VALUES (?, 1, ?) ON CONFLICT(owner) DO NOTHING').bind(owner,payload)
        : env.DB.prepare('UPDATE planner_snapshots SET revision=revision+1, payload=?, updated_at=CURRENT_TIMESTAMP WHERE owner=? AND revision=?').bind(payload,owner,base);
      const result=await statement.run();
      if(result.meta.changes!==1)return json({account:owner,...await readRow(env.DB,owner)},409);
      return json({account:owner,revision:base+1,snapshot:body.snapshot});
    }catch{return json({error:'Temporary synchronization failure'},503)}
  };
}
export default {fetch:makeHandler()};
