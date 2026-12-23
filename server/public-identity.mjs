// Public-account identity adapter prototype. Does not issue or store sessions.
// Authentication UI/session lifecycle is intentionally a separate release gate.
export async function verifyPublicAccount(request,env,requestAuth=fetch){
  if(!env.SUPABASE_URL||!env.SUPABASE_PUBLISHABLE_KEY)throw Error('Public auth not configured');
  const url=new URL(env.SUPABASE_URL);
  if(url.protocol!=='https:'||!url.hostname.endsWith('.supabase.co')||url.pathname!=='/'||url.port||url.username||url.password||url.search||url.hash)throw Error('Invalid auth origin');
  const auth=request.headers.get('authorization')||'';
  if(!/^Bearer [A-Za-z0-9._-]+$/.test(auth)||auth.length>16000)throw Error('Authentication required');
  const response=await requestAuth(url.origin+'/auth/v1/user',{headers:{authorization:auth,apikey:env.SUPABASE_PUBLISHABLE_KEY,accept:'application/json'},redirect:'error'});
  if(!response.ok)throw Error('Authentication required');
  const user=await response.json();
  if(typeof user.id!=='string'||!/^[0-9a-f-]{36}$/i.test(user.id)||user.is_anonymous===true||user.role!=='authenticated')throw Error('Invalid account');
  const identity=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(url.origin+'|'+user.id));
  return {owner:Array.from(new Uint8Array(identity),v=>v.toString(16).padStart(2,'0')).join('')};
}
