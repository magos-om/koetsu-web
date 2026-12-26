// Node-only. The browser receives a short-lived signed cookie, never a password list.
import {createHash, createHmac, randomBytes, timingSafeEqual} from 'node:crypto';

const lifetime = 12 * 60 * 60;
const authentication = () => (process.env.KOETSU_PASSWORDS || '').split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
const secure = () => process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
export const cookieName = () => secure() ? '__Host-koetsu' : 'koetsu-local';
const digest = value => createHash('sha256').update(value).digest();
const ready = keys => keys.length > 0 && keys.every(k => k.length>=20 && k.length<=128 && k !== process.env.DIFY_API_KEY);
export function configured() {
  return ready(authentication());
}
function signature(body,key) {
  return createHmac('sha256',key).update('koetsu/session/v1\0').update(body).digest('base64url');
}
export function validUntil(value,now=Date.now()) {
  const keys=authentication();
  if (!ready(keys) || typeof value!=='string' ||
      !/^\d{10}\.[\w-]{32}\.[\w-]{43}$/.test(value)) return 0;
  const [exp,id,sig]=value.split('.');
  const expiration=Number(exp)*1000;
  if (expiration<=now || expiration>now+lifetime*1000) return 0;
  let ok=false;
  for (const key of keys) {
    const matches=timingSafeEqual(Buffer.from(sig),Buffer.from(signature(exp+'.'+id,key)));
    ok ||=matches;
  }
  return ok ? expiration : 0;
}

export const reply = (data,status=200,headers={})=>Response.json(data,{status,
  headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',...headers}});

function originOK(req) {
  const origin=req.headers.get('origin');
  const host=req.headers.get('host') || new URL(req.url).host;
  const site=req.headers.get('sec-fetch-site');
  const local=/^(?:127\.0\.0\.1|localhost|\[::1\])(?::\d+)?$/.test(host);
  return (!site || site==='same-origin') && (origin==='https://'+host ||
    (local && process.env.VERCEL!=='1' && origin==='http://'+host));
}
function withCookie(data,value='',age=0) {
  return reply(data,200,{'Set-Cookie':cookieName()+'='+value+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+age+(secure()?'; Secure':'')});
}

// Local burst protection. A distributed limit is configured at the Vercel firewall.
const failures=new Map();
const limit=8, period=60_000;
function bucket(req,now) {
  const ip=(process.env.VERCEL==='1'?req.headers.get('x-real-ip'):null)||'local';
  const prior=failures.get(ip);
  if(prior?.until>now)return prior;
  if(failures.size>=4096) {
    for(const [k,v] of failures) if(v.until<=now)failures.delete(k);
    if(failures.size>=4096)failures.delete(failures.keys().next().value);
  }
  const entry={count:0,until:now+period};
  failures.set(ip,entry);
  return entry;
}
async function readPassword(req) {
  if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json' ||
      Number(req.headers.get('content-length'))>2048 || !req.body) return '';
  let data=Buffer.alloc(0);
  for await (const chunk of req.body) {
    if (data.length+chunk.length>2048)return '';
    data=Buffer.concat([data,chunk]);
  }
  const value=JSON.parse(data.toString('utf8'))?.password;
  return typeof value==='string' && value.length<=128 ? value : '';
}

export async function session(req) {
  if(!originOK(req))return reply({error:'このサイトからログインしてください。'},403);
  if(req.method==='DELETE')return withCookie({ok:true});
  if(req.method!=='POST')return reply({error:'許可されていない操作です。'},405);
  const keys=authentication();
  if(!ready(keys))return reply({error:'ログインの設定が完了していません。管理者にお問い合わせください。'},503);
  const entry=bucket(req,Date.now());
  if(entry.count>=limit)return reply({error:'ログイン試行が続いています。1分後に再度お試しください。'},429,{'Retry-After':'60'});
  entry.count++;
  const input=digest(await readPassword(req).catch(()=>''));
  let matched=null;
  for (const key of keys) if(timingSafeEqual(input,digest(key)))matched=key;
  if (!matched) return reply({error:'パスワードを確認してください。'},401);
  entry.count=0;
  const exp=Math.floor(Date.now()/1000)+lifetime;
  const body=exp+'.'+randomBytes(24).toString('base64url');
  return withCookie({expires:exp*1000},body+'.'+signature(body,matched),lifetime);
}
