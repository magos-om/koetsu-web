import test from 'node:test';
import assert from 'node:assert/strict';
import {handle} from '../lib/dify.mjs';

const origin='https://koetsu.example';
const env={DIFY_API_KEY:'test-only',NEXT_PUBLIC_API_URL:'https://dify.example/v1/'};
const article='　計900人。\n';
const issue={id:1, start_index:1, end_index:6, original:'計900人', correction:'計800人',
  category:'fact_consistency',type:'calculation_error',status:'needs_review',reason:'内訳と合計の不一致。'};
function request(text=article,headers={}) {
  return new Request(origin+'/api/proofread',{method:'POST',headers:{origin,'Content-Type':'application/json',...headers},
    body:JSON.stringify({target_text:text})});
}
function stream(s) {
  const bytes=new TextEncoder().encode(s);
  const body=new ReadableStream({start(controller){
    for (let i=0;i<bytes.length;i+=5) controller.enqueue(bytes.subarray(i,i+5));
    controller.close();
  }});
  return new Response(body,{headers:{'Content-Type':'text/event-stream; charset=utf-8'}});
}

test('サーバーから入力どおりの文章を送り、分割されたイベントの終了結果だけを返す',async()=>{
  const response=await handle(request(),env,async(url,opts)=>{
    assert.equal(url,'https://dify.example/v1/workflows/run');
    assert.equal(opts.method,'POST');
    assert.equal(opts.headers.Authorization,'Bearer '+env.DIFY_API_KEY);
    const body=JSON.parse(opts.body);
    assert.deepEqual(body.inputs,{target_text:article});
    assert.equal(body.response_mode,'streaming');
    assert.ok(body.user);
    const data={status:'succeeded',outputs:{text:{corrections:[{...issue,extra:'internal'}]},other:'private'}};
    return stream('event: ping\r\n\r\ndata: {"event":"node_finished"}\r\n\r\ndata: '+
      JSON.stringify({event:'workflow_finished',data})+'\r\n\r\n');
  });
  assert.equal(response.status,200);
  assert.equal(response.headers.get('cache-control'),'no-store');
  assert.deepEqual(await response.json(),{corrections:[issue]});
});

test('Dify Cloud の接続先を既定値にし、JSON文字列とオブジェクトを受け取る',async()=>{
  for (const value of [{corrections:[]},'{"corrections":[]}']) {
    const response=await handle(request('📚'.repeat(10000)),{DIFY_API_KEY:env.DIFY_API_KEY},async(url)=>{
      assert.equal(url,'https://api.dify.ai/v1/workflows/run');
      return Response.json({data:{status:'succeeded',outputs:{text:value}}});
    });
    assert.deepEqual(await response.json(),{corrections:[]});
  }
});

test('設定エラーや不正な入力ではワークフローを実行しない',async()=>{
  let calls=0;
  const send=()=>{calls++;throw new Error();};
  for (const [req,config,expected] of [
    [request(),{},503],
    [request(),{...env,DIFY_API_BASE_URL:'http://dify.example/v1'},503],
    [request('　\n'),env,400],
    [request('甲'.repeat(10001)),env,413],
    [request('甲'.repeat(50000)),env,413],
    [request(article,{origin:'https://another.example'}),env,403],
    [request(article,{'sec-fetch-site':'cross-site'}),env,403],
    [request(article,{'content-type':'text/plain'}),env,415],
  ]) assert.equal((await handle(req,config,send)).status,expected);
  assert.equal(calls,0);
});

test('中断、実行失敗、未知のstatusを「指摘なし」と扱わず、内部エラーを原文のまま返さない',async()=>{
  for (const reply of [
    stream('data: {"event":"workflow_started"}\n'),
    stream('data: {"event":"error","message":"private"}'),
    Response.json({data:{status:'failed',outputs:{text:{corrections:[]}},error:'private'}}),
    Response.json({data:{status:'succeeded',outputs:{text:{corrections:[{...issue,status:'private'}]}}}}),
    new Response('private',{status:401}),
  ]) {
    const response=await handle(request(),env,async()=>reply);
    assert.equal(response.status,502);
    assert.doesNotMatch(await response.text(),/test-only|private|計900人/);
  }
});

test('タイムアウトした接続を切断する',async()=>{
  const response=await handle(request(),env,(_url,{signal})=>new Promise((_,reject)=>{
    signal.addEventListener('abort',()=>reject(signal.reason),{once:true});
  }),15);
  assert.equal(response.status,504);
});

test('認証・権限エラーを区別し、原稿、キー、Difyからの自由文は表示しない',async()=>{
  for (const [status,code,expected] of [
    [401,'unauthorized',/APIキー.*IP制限/],
    [403,'app_api_disabled',/APIが無効/],
    [403,'app_not_found',/アプリが見つかりません/],
    [403,'app_abnormal_status',/実行できない状態/],
    [403,'workspace_archived',/アーカイブ/],
    [403,'forbidden',/アクセス権限/],
    [403,'private',/アクセス権限/],
    [401,null,/APIキー/],
  ]) {
    const info='private '+env.DIFY_API_KEY+' '+article;
    const response=await handle(request(),env,async()=>code
      ? Response.json({code,message:info,status},{status}) : new Response(info,{status}));
    assert.equal(response.status,502);
    const {error}=await response.json();
    assert.ok(error.includes('HTTP '+status));
    assert.match(error,expected);
    assert.doesNotMatch(error,/private|test-only|計900人/);
  }
});

test('アプリIDや変数名、引用符を誤って貼り付けた場合は送信前に知らせる',async()=>{
  let calls=0;
  for (const key of ['DIFY_API_KEY=test-only','"test-only"',"'test-only'",'Bearer test-only','12345678-1234-1234-1234-123456789012']) {
    const response=await handle(request(),{...env,DIFY_API_KEY:key},async()=>{calls++});
    assert.equal(response.status,503);
    const {error}=await response.json();
    assert.match(error,/書式|アプリID/);
    assert.ok(!error.includes(key));
  }
  assert.equal(calls,0);
});
