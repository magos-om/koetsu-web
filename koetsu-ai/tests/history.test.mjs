import test from 'node:test';
import assert from 'node:assert/strict';
import {correct, decode, located} from '../lib/review.mjs';
import {emptyHistory, remember, step} from '../lib/history.mjs';

function original() {
  const text='見れる本は９冊';
  const rows=[['見れる','見られる',0,'confirmed'],['９冊','８冊',5,'needs_review']];
  const items=decode(text,rows.map(([original,correction,start_index,status],id)=>({
    original,correction,start_index,status,id,end_index:start_index+original.length,
    reason:'確認',category:'sample',type:'typo'
  })));
  return {draft:{text,items,selected:0,state:'ready'},start:2,end:3,top:80,sideTop:25};
}

test('修正、要確認の反映を順番に戻すと文字数の違う原稿と指摘位置が一致し、再度進める',()=>{
  const a=original();
  const b={draft:{...correct(a.draft.text,a.draft.items,0),selected:1,state:'ready'}};
  const c={draft:{...correct(b.draft.text,b.draft.items,1,{approved:true}),selected:null,state:'done'}};
  assert.equal(c.draft.text,'見られる本は８冊');
  const history=remember(remember(emptyHistory(),a),b);
  const undo=step(history,c,'undo');
  assert.deepEqual(undo.target,b);
  assert.equal(undo.target.draft.items[0].start,6);
  assert.ok(located(undo.target.draft.text,undo.target.draft.items[0]));
  const first=step(undo.history,undo.target,'undo');
  assert.deepEqual(first.target,a);
  assert.equal(step(first.history,first.target,'undo'),null);
  const redo=step(first.history,first.target,'redo');
  assert.deepEqual(redo.target,b);
  const last=step(redo.history,redo.target,'redo');
  assert.deepEqual(last.target,c);
  assert.equal(step(last.history,last.target,'redo'),null);
});

test('手入力を戻すと指摘も復元し、別の編集を行うとやり直し履歴を消す',()=>{
  const a=original();
  const edit={draft:{text:'別の原稿',items:[],state:'edited',selected:null}};
  const undo=step(remember(emptyHistory(),a),edit,'undo');
  assert.deepEqual(undo.target,a);
  assert.equal(undo.history.future.length,1);
  const branch=remember(undo.history,undo.target);
  assert.equal(step(branch,edit,'redo'),null);
  assert.equal(step(branch,edit,'undo').target.draft.items.length,2);
});

test('履歴は直近100操作に制限し、新しいタブや再ログインには引き継がない',()=>{
  let h=emptyHistory();
  for(let i=0;i<106;i++) h=remember(h,{draft:{text:String(i)}});
  assert.equal(h.past.length,100);
  assert.equal(h.past[0].draft.text,'6');
  assert.deepEqual(emptyHistory(),{past:[],future:[]});
});
