import test from 'node:test';
import assert from 'node:assert/strict';
import {LIMIT, correct, decode, lengthOf, located} from '../lib/review.mjs';

function row(start, original, correction, status='confirmed', id=1) {
  return {id, original, correction, status, type:'typo', category:'character_notation',
    start_index:start, end_index:start===null?null:start+lengthOf(original), reason:'原文を確認。'};
}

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
