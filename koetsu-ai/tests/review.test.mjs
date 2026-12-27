import test from 'node:test';
import assert from 'node:assert/strict';
import {LIMIT, correct, decode, dismissFinding, lengthOf, located, markRuns} from '../lib/review.mjs';
import {emptyHistory, remember, step} from '../lib/history.mjs';

function row(start, original, correction, status='confirmed', id=1) {
  return {id, original, correction, status, type:'typo', category:'character_notation',
    start_index:start, end_index:start===null?null:start+lengthOf(original), reason:'原文を確認。'};
}

test('長文の改行・絵文字・同じ語を含む原稿で、原文をそのまま各指摘範囲に分ける',()=>{
  const prefix='一行目📚\n\n見れる。'.repeat(800);
  const text=prefix+'見れる\n旧\n館\n';
  const n=lengthOf(prefix);
  const items=decode(text,[row(n+4,'旧\n館','新館','needs_review'),row(n,'見れる','見られる')]);
  const runs=markRuns(text,items,1);
  assert.equal(runs.map(t=>text.slice(t.start,t.end)).join(''),text);
  assert.deepEqual(runs.filter(t=>t.item).map(t=>[text.slice(t.start,t.end),t.item.needsReview]),
    [['見れる',false],['旧\n館',true]]);
  assert.equal(runs[1].start,prefix.length);
});

test('重複する指摘は選択した範囲を優先して原稿を二重に表示しない',()=>{
  const text='市立図書館前';
  const items=decode(text,[row(0,'市立図書館','図書館'),row(2,'図書館前','駅前','needs_review')]);
  for(const selected of [0,1]) {
    const runs=markRuns(text,items,selected);
    assert.equal(runs.map(t=>text.slice(t.start,t.end)).join(''),text);
    assert.equal(runs[1].item.key,selected);
  }
  const draft=dismissFinding({text,items,selected:0},0);
  assert.equal(draft.selected,1);
  assert.equal(draft.items[0].start,2);
  assert.equal(markRuns(text,draft.items,1).at(-1).item.original,'図書館前');
});

test('修正不要は選んだ一件だけを消す。取り消し・やり直しで原稿とマーカーを保つ',()=>{
  const text='本本と本本。';
  const items=decode(text,[row(0,'本本','本'),row(3,'本本','本','needs_review')]);
  const before={draft:{text,items,state:'ready',selected:0},top:750};
  const after={draft:dismissFinding(before.draft,1),top:750};
  assert.equal(after.draft.text,text);
  assert.deepEqual(after.draft.items,[items[0]]);
  assert.equal(after.draft.selected,0);
  assert.equal(before.draft.items.length,2);
  const undone=step(remember(emptyHistory(),before),after,'undo');
  assert.deepEqual(undone.target,before);
  const redone=step(undone.history,undone.target,'redo');
  assert.deepEqual(redone.target,after);
  const done=dismissFinding(after.draft,0);
  assert.deepEqual(done,{text,items:[],selected:null,state:'done'});
  assert.deepEqual(markRuns(text,done.items,null),[{start:0,end:text.length}]);
});

test('訂正案や位置のない指摘も修正不要にでき、不明なキーは無視する',()=>{
  const text='初の試み';
  const items=decode(text,[row(null,'試み','計画'),row(0,'初',null,'needs_review')]);
  const draft={text,items,selected:1,state:'ready'};
  assert.equal(dismissFinding(draft,99),draft);
  assert.equal(markRuns(text,items,1).filter(t=>t.item).length,1);
  const next=dismissFinding(draft,1);
  assert.equal(next.selected,null);
  assert.equal(next.state,'ready');
  assert.equal(next.text,text);
  assert.equal(dismissFinding(next,0).state,'done');
});

test('同じ表現が複数あっても、絵文字の後にある指定箇所だけを修正する',()=>{
  const text='📚本をを\n𠮷をを';
  const items=decode(text,[row(6,'をを','を')]);
  assert.equal(items[0].start,8);
  assert.equal(items[0].needsReview,false);
  assert.deepEqual(correct(text,items,0),{text:'📚本をを\n𠮷を',items:[]});
});

test('要確認は承認するまで変更しない。前後の指摘も保持する',()=>{
  const text='本は計900冊。';
  const items=decode(text,[row(0,'本','雑誌'),row(2,'計900冊','計800冊','needs_review',2),row(7,'。','！','confirmed',3)]);
  assert.equal(items[1].needsReview,true);
  assert.throws(()=>correct(text,items,1),/確認/);
  assert.equal(items.length,3);
  const result=correct(text,items,1,{approved:true});
  assert.equal(result.text,'本は計800冊。');
  assert.equal(result.items.length,2);
  assert.ok(result.items.every(i=>located(result.text,i)));
});

test('修正で文字数が変わると後ろの指摘が移動する。空文字の指示で削除する',()=>{
  const text='見れるをを。';
  const items=decode(text,[row(0,'見れる','見られる'),row(3,'を','','confirmed',2),row(4,'を','よ','confirmed',3)]);
  const first=correct(text,items,0);
  assert.deepEqual(first.items.map(i=>i.start),[4,5]);
  const second=correct(first.text,first.items,1);
  assert.equal(second.text,'見られるを。');
  assert.equal(second.items[0].start,4);
  assert.equal(correct(second.text,second.items,2).text,'見られるよ。');
});

test('訂正案が null のときは明示した内容と承認の両方が必要',()=>{
  for (const status of ['confirmed','needs_review']) {
    const text='全国初の施設';
    const items=decode(text,[row(0,'全国初',null,status)]);
    assert.equal(items[0].needsReview,status==='needs_review');
    assert.throws(()=>correct(text,items,0,{manual:'県内初'}));
    for(const manual of [undefined,'','　','全国初']) {
      assert.throws(()=>correct(text,items,0,{approved:true,manual}));
    }
    assert.equal(correct(text,items,0,{approved:true,manual:'県内初'}).text,'県内初の施設');
  }
});

test('要確認の削除も承認前には適用しない',()=>{
  const text='本本';
  const items=decode(text,[row(1,'本','','needs_review')]);
  assert.throws(()=>correct(text,items,0));
  assert.equal(correct(text,items,0,{approved:true}).text,'本');
});

test('位置不明、範囲外、原文不一致、重複のある場合は推測で置き換えない',()=>{
  const text='市立図書館';
  for(const pos of [null,-1,0,8]) {
    const items=decode(text,[row(pos,'図書館','公民館')]);
    assert.equal(items[0].start,null);
    assert.throws(()=>correct(text,items,0,{approved:true}));
  }
  const items=decode(text,[row(0,'市立図書館','図書館'),row(2,'図書館','博物館','confirmed',2)]);
  assert.throws(()=>correct('私立図書館',items,0));
  const result=correct(text,items,0);
  assert.equal(result.items[0].overlap,true);
  assert.throws(()=>correct(result.text,result.items,1));
});

test('未知の状態や必須項目の欠落は自動修正しない。空配列は指摘なし',()=>{
  assert.deepEqual(decode('文章',[]),[]);
  const item=row(0,'文','紋');
  for(const invalid of [{status:'unknown'},{type:'other'},{correction:undefined},{start_index:0.5}]) {
    assert.throws(()=>decode('文章',[{...item,...invalid}]));
  }
});

test('10,000字を超える修正は反映しない',()=>{
  const text='甲'.repeat(LIMIT);
  const items=decode(text,[row(0,'甲','甲乙')]);
  assert.throws(()=>correct(text,items,0),/10,000/);
});
