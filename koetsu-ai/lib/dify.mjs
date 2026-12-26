import { randomUUID } from 'node:crypto';
import { lengthOf, LIMIT, validateCorrections } from './review.mjs';

class ClientError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}
const workflowError = () => new ClientError(502, 'Difyの校閲処理が完了しませんでした。ワークフローの実行履歴を確認してください。');
const outputError = () => new ClientError(502, '校閲結果を読み取れません。Difyの終了ノードの出力 text.corrections を確認してください。');
const json = (data, status=200) => Response.json(data, {status, headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});

function config(env) {
  const key = env.DIFY_API_KEY?.trim();
  if (!key) throw new ClientError(503,'DifyのAPIキーが未設定です。サーバーの DIFY_API_KEY を確認してください。');
  if (/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(key))
    throw new ClientError(503,'DIFY_API_KEY にアプリIDの形式の値が入っています。「校閲AI_json」のAPIキーを設定して再デプロイしてください。');
  if (/[^!-~]|^["'`]|["'`]$|^(?:DIFY_API_KEY|NEXT_PUBLIC_APP_KEY)=|^Bearer\s/i.test(key))
    throw new ClientError(503,'DIFY_API_KEY の書式を確認してください。値には引用符、変数名、Bearer を付けず、APIキーだけを入力して再デプロイしてください。');
  let base;
  try {
    base = new URL(env.DIFY_API_BASE_URL?.trim() || env.NEXT_PUBLIC_API_URL?.trim() || 'https://api.dify.ai/v1');
    const local = ['localhost','127.0.0.1','[::1]'].includes(base.hostname);
    if (base.username || base.password || base.search || base.hash ||
      !(base.protocol === 'https:' || (local && base.protocol === 'http:'))) throw Error();
  } catch { throw new ClientError(503,'DifyのAPIベースURLを確認してください。'); }
  return {key,endpoint:base.href.replace(/\/+$/,'')+'/workflows/run'};
}

// Only return fixed messages. An upstream message or HTML error can contain private data.
async function accessError(response) {
  const status=response.status;
  let code;
  try { code=(await response.json())?.code; } catch { /* A gateway may return HTML. */ }
  const denied=detail=>new ClientError(502,'Dify接続先から HTTP '+status+' が返されました。'+detail);
  switch (code) {
    case 'app_api_disabled':
      return denied('このアプリのAPIが無効です。Difyの「バックエンドサービス API」を確認してください。');
    case 'workspace_archived':
      return denied('ワークスペースがアーカイブされています。Difyの管理者に確認してください。');
    case 'app_not_found':
      return denied('対象アプリが見つかりません。「校閲AI_json」のAPIエンドポイントとキーの組み合わせを確認してください。');
    case 'app_abnormal_status':
      return denied('アプリを実行できない状態です。Difyで対象アプリの状態を確認してください。');
    default:
      return denied(status===401
        ? '「校閲AI_json」のAPIキーと接続先を確認してください。DifyでIP制限を使っている場合はVercelからの接続許可も確認してください。'
        : '実行が拒否されました。Difyの「バックエンドサービス API」の有効状態、アクセス権限、プラン制限を確認してください。');
  }
}

async function manuscript(req) {
  if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json')
    throw new ClientError(415,'JSON形式で送信してください。');
  const limit = 128 * 1024;
  if (Number(req.headers.get('content-length')) > limit) throw new ClientError(413,'送信データが大きすぎます。');
  let text;
  try {
    const reader = req.body.getReader();
    const decoder = new TextDecoder('utf-8',{fatal:true});
    let raw='', bytes=0;
    while(true) {
      const part = await reader.read();
      if (part.done) break;
      bytes += part.value.length;
      if (bytes > limit) { reader.cancel().catch(()=>{}); throw new ClientError(413,'送信データが大きすぎます。'); }
      raw += decoder.decode(part.value,{stream:true});
    }
    text = JSON.parse(raw + decoder.decode())?.target_text;
  } catch(err) {
    if (err instanceof ClientError) throw err;
    throw new ClientError(400,'送信データを読み取れませんでした。');
  }
  if (typeof text !== 'string' || !text.trim()) throw new ClientError(400,'原稿を入力してください。');
  if (lengthOf(text)>LIMIT) throw new ClientError(413,'原稿は10,000字以内にしてください。');
  return text; // no trim: positions depend on the exact input
}

function extract(data) {
  if (data?.status && data.status!=='succeeded') throw workflowError();
  try {
    let value = data.outputs.text;
    if (typeof value === 'string') value = JSON.parse(value);
    return {corrections:validateCorrections(value.corrections)};
  } catch { throw outputError(); }
}

async function consume(response) {
  if (!response.headers.get('content-type')?.includes('text/event-stream')) {
    const body = await response.json();
    return extract(body?.data ?? body);
  }
  // A Dify data line can be split mid-character across network chunks.
  let pending = '';
  function processLine(line) {
    if (!line.startsWith('data:') || !line.slice(5).trim()) return;
    const event = JSON.parse(line.slice(5));
    if (event.event==='workflow_finished') return extract(event.data);
    if (event.event==='error' || event.event==='workflow_paused') throw workflowError();
  }
  for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
    const lines = (pending+chunk).split('\n');
    pending = lines.pop();
    if (pending.length>16*1024*1024) throw outputError();
    for (const line of lines) {
      const result=processLine(line);
      if (result) return result;
    }
  }
  const last=processLine(pending);
  if (last) return last;
  throw new ClientError(502,'Difyとの接続が途中で終了しました。もう一度お試しください。');
}

export async function handle(req, env=process.env, send=fetch, timeoutMs=285000) {
  const controller=new AbortController();
  const abort=()=>controller.abort();
  const timer=setTimeout(abort,timeoutMs);
  req.signal.addEventListener('abort',abort,{once:true});
  try {
    const origin = req.headers.get('origin');
    const site = req.headers.get('sec-fetch-site');
    const host = req.headers.get('host') || new URL(req.url).host;
    if ((origin && !['https://'+host,'http://'+host].includes(origin)) ||
        (site && !['same-origin','none'].includes(site))) throw new ClientError(403,'別のサイトからの送信は許可されていません。');
    const {key,endpoint}=config(env);
    const text=await manuscript(req);
    if (req.signal.aborted) throw new ClientError(499,'校閲を中止しました。');
    const response=await send(endpoint,{
      method:'POST',redirect:'error',cache:'no-store',signal:controller.signal,
      headers:{'Authorization':'Bearer '+key,'Content-Type':'application/json'},
      body:JSON.stringify({inputs:{target_text:text},response_mode:'streaming',user:'proof-'+randomUUID()})
    });
    if (!response.ok) {
      if ([401,403].includes(response.status)) throw await accessError(response);
      if (response.status===429) throw new ClientError(429,'Difyの利用上限に達しました。時間をおいてお試しください。');
      if ([408,504,524].includes(response.status)) throw new ClientError(504,'Difyの応答がタイムアウトしました。原稿を短くしてお試しください。');
      throw new ClientError(502,'DifyのAPIの接続先とワークフローの公開状態を確認してください。');
    }
    return json(await consume(response));
  } catch(error) {
    if (error instanceof ClientError) return json({error:error.message},error.code);
    if (controller.signal.aborted) return json({error:'校閲がタイムアウトしました。原稿を短くしてお試しください。'},504);
    if (error instanceof SyntaxError) return json({error:outputError().message},502);
    return json({error:'Difyと通信できませんでした。接続先を確認してください。'},502);
  } finally {
    clearTimeout(timer);
    req.signal.removeEventListener('abort',abort);
    abort();
  }
}
