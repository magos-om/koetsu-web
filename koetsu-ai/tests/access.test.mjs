import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {configured,session,validUntil} from '../lib/access.mjs';

const user=()=>randomBytes(24).toString('base64url');
const a=user(), b=user(), app='https://example.invalid';
const req=(password,origin=app,method='POST')=>new Request(app+'/api/session',{
  method,headers:{origin,'Content-Type':'application/json'},body:JSON.stringify({password})
});
async function login(password) {
  const started=Math.floor(Date.now()/1000)*1000;
  const res=await session(req(password));
  assert.equal(res.status,200);
  const {expires}=await res.json();
  assert.ok(expires>=started+12*3600_000 && expires<=Date.now()+12*3600_000);
  assert.match(res.headers.get('cache-control'),/no-store/);
  const cookie=res.headers.get('set-cookie');
  for (const name of ['__Host-koetsu=','HttpOnly','Secure','SameSite=Lax','Max-Age=43200'])
    assert.ok(cookie.includes(name));
  assert.ok(!cookie.includes(password));
  const token=cookie.split(';')[0].split('=')[1];
  assert.equal(validUntil(token),expires);
  return token;
}

test('認証なし、パスワード未設定、短い値、APIキーの流用を拒否',async()=>{
  process.env.VERCEL='1';
  process.env.DIFY_API_KEY=user();
  for(const passwords of ['', 'short', a+'\nshort', process.env.DIFY_API_KEY]) {
    process.env.KOETSU_PASSWORDS=passwords;
    assert.equal(configured(),false);
    assert.equal((await session(req(a))).status,503);
  }
  assert.equal(validUntil(undefined),0);
});
test('ログインから12時間の直前まで有効で、期限に達すると失効する',async()=>{
  process.env.VERCEL='1';
  process.env.KOETSU_PASSWORDS=a;
  const token=await login(a);
  const expires=validUntil(token);
  assert.equal(validUntil(token,expires-1),expires);
  assert.equal(validUntil(token,expires),0);
});
test('複数のパスワードを独立して扱い、削除した分だけセッションも無効になる',async()=>{
  process.env.KOETSU_PASSWORDS=a+'\r\n'+b+'\n';
  assert.equal(configured(),true);
  const tokenA=await login(a), tokenB=await login(b);
  assert.ok(validUntil(tokenA) && validUntil(tokenB));
  assert.notEqual(tokenA,await login(a));
  assert.equal(validUntil(tokenA+'x'),0);
  assert.equal(validUntil(tokenA.replace(/.$/,c=>c==='a'?'b':'a')),0);
  process.env.KOETSU_PASSWORDS=b;
  assert.equal(validUntil(tokenA),0);
  assert.ok(validUntil(tokenB));
});
test('別サイトからのログインとログアウトを拒否し、ログアウトでCookieを消す',async()=>{
  process.env.KOETSU_PASSWORDS=a;
  for (const method of ['POST','DELETE']) {
    assert.equal((await session(req(a,'https://other.invalid',method))).status,403);
  }
  const response=await session(req('',app,'DELETE'));
  assert.equal(response.status,200);
  assert.match(response.headers.get('set-cookie'),/Max-Age=0/);
});
test('無効なパスワードを拒否し、連続試行を一時制限する',async()=>{
  process.env.KOETSU_PASSWORDS=a;
  await login(a);
  for(let i=0;i<8;i++) {
    const res=await session(req(i===0?'x'.repeat(4096):b));
    assert.equal(res.status,401);
    assert.ok(!res.headers.has('set-cookie'));
    const body=await res.text();
    assert.ok(!body.includes(a) && !body.includes(b));
  }
  assert.equal((await session(req(b))).status,429);
});
