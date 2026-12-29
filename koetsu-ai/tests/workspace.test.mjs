import test from 'node:test';
import assert from 'node:assert/strict';
import {newDraft,reviewed,filtered,neighbor,accept,skip,editText,revert,reversible,sessionNotice} from '../lib/workspace.mjs';
import {lengthOf,located,markRuns} from '../lib/review.mjs';
import {emptyHistory,remember,step} from '../lib/history.mjs';

function make(text,...rows) {
  return reviewed(text,rows.map(([start,original,correction,status='confirmed'],id)=>({
    id,type:'typo',category:'test',reason:'指摘',start_index:start,
    end_index:start==null?null:start+lengthOf(original),original,correction,status,
  })));
}
function check(draft) {
  for (const row of draft.items) if (row.start!=null) assert.ok(located(draft.text,row));
  for (const row of draft.changes) if (row.start!=null) assert.ok(reversible(draft.text,row));
  assert.ok(draft.total>=draft.items.length);
  const runs=markRuns(draft.text,draft.items,draft.selected);
  assert.equal(runs.map(r=>draft.text.slice(r.start,r.end)).join(''),draft.text);
}
const basic=()=>make('本は９冊、見れる図書館は全国初。',[5,'見れる','見られる'],[12,'全国初',null,'needs_review'],[2,'９冊','８冊','needs_review']);

test('指摘は原稿順。絞り込み後の前後移動は先頭と末尾を循環',()=>{
  const d=basic();
  const q=filtered(d.items,'review');
  assert.deepEqual(q.map(i=>i.original),['９冊','全国初']);
  assert.equal(filtered(d.items,'regular')[0].key,1);
  assert.equal(filtered(d.items,'all').length,3);
  assert.equal(neighbor(q,0,-1),q[1]);
  assert.equal(neighbor(q,2,1),q[0]);
  assert.equal(neighbor([],0,1),undefined);
  const t=skip(d,0,'review');
  assert.equal(t.selected,2);
  assert.equal(t.total-t.items.length,1);
  assert.equal(t.changes.length,0);
});

test('要確認と手動訂正を記録し、途中の訂正だけを取り消して進捗とマーカーを戻す',()=>{
  const d=basic();
  assert.throws(()=>accept(d,d.items[0]),/確認/);
  const a=accept(d,d.items[1]);
  const b=accept(a,a.items[1],{approved:true,manual:'県内で初めて'});
  const c=accept(b,b.items[0],{approved:true});
  assert.equal(c.text,'本は８冊、見られる図書館は県内で初めて。');
  assert.equal(c.total-c.items.length,3);
  assert.equal(c.changes[1].replacement,'県内で初めて');
  const restored=revert(c,c.changes[1]);
  assert.equal(restored.text,'本は８冊、見られる図書館は全国初。');
  assert.equal(restored.total-restored.items.length,2);
  assert.equal(restored.items[0].correction,null);
  assert.equal(restored.items[0].needsReview,true);
  assert.equal(restored.selected,2);
  const again=revert(restored,restored.changes[1]);
  assert.equal(again.text,'本は８冊、見れる図書館は全国初。');
  const all=revert(again,again.changes[0]);
  assert.equal(all.text,d.text);
  assert.deepEqual(all.items,d.items);
  for (const s of [a,b,c,restored,again,all]) check(s);
});

test('改行や絵文字を挿入してから、同じ表現の正しい箇所に修正・個別取り消し',()=>{
  const a=make('本本と本本',[0,'本本','本'],[3,'本本','本']);
  const b=accept(a,a.items[1]);
  const c=editText(b,'📚\n'+b.text,{start:0,end:0});
  const d=accept(c,c.items[0]);
  assert.equal(d.text,'📚\n本と本');
  const e=revert(d,d.changes[1]);
  assert.equal(e.text,'📚\n本と本本');
  assert.equal(e.items[0].start,5);
  check(e);
});

test('同じ語の連続では範囲選択とBackspace、Deleteの向きに従う',()=>{
  const before=make('字字字',[0,'字','あ'],[1,'字','い'],[2,'字','う']);
  for (const selection of [{start:1,end:2},{start:2,end:2,inputType:'deleteContentBackward'},{start:1,end:1,inputType:'deleteContentForward'}]) {
    const d=editText(before,'字字',selection);
    assert.deepEqual(d.items.map(i=>[i.key,i.start]),[[0,0],[2,1]]);
    assert.equal(d.total,2);
    assert.equal(d.total-d.items.length,0);
    assert.equal(d.removed,1);
    check(d);
  }
});

test('手入力で書き換えた指摘だけを除き、未確認の変更を確認済みに数えない',()=>{
  const before=basic();
  const after=editText(before,'本は７冊、見れる図書館は全国初。',{start:2,end:3});
  assert.deepEqual(after.items.map(i=>i.key),[1,2]);
  assert.equal(after.removed,1);
  assert.equal(after.total,2);
  assert.ok(after.edited);
  const middle=editText(after,after.text.replace('見れる','見えれる'),{start:6,end:6});
  assert.deepEqual(middle.items.map(i=>i.key),[2]);
  check(middle);
  const end=editText(middle,middle.text+'追記');
  check(end);
  assert.equal(end.items.length,1);
  assert.deepEqual(editText(end,''),newDraft());
});

test('再編集した訂正は同じ文言が他にあっても上書きしない',()=>{
  const d=make('旧館と新館',[0,'旧館','新館']);
  const a=accept(d,d.items[0]);
  const b=editText(a,'別館と新館',{start:0,end:1});
  assert.equal(reversible(b.text,b.changes[0]),false);
  assert.throws(()=>revert(b,b.changes[0]),/個別/);
  assert.throws(()=>revert(b,a.changes[0]),/個別/);
  assert.equal(b.text,'別館と新館');
});

test('重複する指摘と削除の訂正を取り消しても、修正不要を選んだ指摘は復活しない',()=>{
  const d=make('市立図書館前',[0,'市立図書館',''],[2,'図書館前','博物館前'],[2,'図書館','美術館']);
  const a=accept(d,d.items[0]);
  assert.equal(a.text,'前');
  const b=skip(a,2);
  const c=revert(b,b.changes[0]);
  assert.deepEqual(c.items.map(i=>i.key),[0,1]);
  assert.ok(c.items.every(i=>located(c.text,i)));
  assert.equal(c.total-c.items.length,1);
  const conflict=editText(a,'駅前',{start:0,end:0});
  assert.equal(reversible(conflict.text,conflict.changes[0]),false);
});

test('隣接した削除をどちらの順に取り消しても元の文字順になる',()=>{
  const d=make('甲乙丙',[0,'甲',''],[1,'乙','']);
  for (const first of [0,1]) {
    const a=accept(d,d.items[first]);
    const b=accept(a,a.items[0]);
    for (const order of [0,1]) {
      const c=revert(b,b.changes[order]);
      const last=revert(c,c.changes[0]);
      check(c);check(last);
      assert.equal(last.text,d.text);
      assert.deepEqual(last.items,d.items);
    }
  }
});

test('再校閲後の個別取り消しは古い指摘を新結果に混ぜない',()=>{
  const d=basic();
  const c=accept(d,d.items[1]);
  const next=reviewed(c.text,[],c.changes);
  const back=revert(next,next.changes[0]);
  assert.equal(back.text,d.text);
  assert.equal(back.total,0);
  assert.equal(back.items.length,0);
  assert.ok(back.edited);
});

test('個別取り消しも元に戻す、やり直す、全文削除と共存する',()=>{
  const d=basic();
  const a=accept(d,d.items[1]);
  const b=revert(a,a.changes[0]);
  const h=remember(remember(emptyHistory(),{draft:a}),{draft:b});
  const back=step(h,{draft:newDraft()},'undo');
  assert.deepEqual(back.target.draft,b);
  const first=step(back.history,back.target,'undo');
  assert.equal(first.target.draft.changes.length,1);
  assert.equal(step(first.history,first.target,'redo').target.draft.changes.length,0);
});

test('取り消しの結果が1万字を超える場合も停止する',()=>{
  const d=make('甲乙丙',[0,'甲乙','甲']);
  const a=accept(d,d.items[0]);
  const b=editText(a,a.text+'あ'.repeat(9998),{start:2,end:2});
  assert.throws(()=>revert(b,b.changes[0]),/10,000/);
});

test('ログイン期限の10分前、復帰時、失効直前の通知をサーバーの期限から計算',()=>{
  const until=12*3600000;
  assert.deepEqual(sessionNotice(until,0),{minutes:null,wait:until-600000});
  assert.deepEqual(sessionNotice(until,until-600001),{minutes:null,wait:1});
  assert.deepEqual(sessionNotice(until,until-600000),{minutes:10,wait:60000});
  assert.deepEqual(sessionNotice(until,until-60200),{minutes:2,wait:200});
  assert.deepEqual(sessionNotice(until,until-50),{minutes:1,wait:50});
  assert.deepEqual(sessionNotice(until,until+1000),{minutes:0,wait:0});
});
