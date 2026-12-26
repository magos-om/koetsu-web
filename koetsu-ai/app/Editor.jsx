'use client';

import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {LIMIT, lengthOf, decode, correct, located} from '../lib/review.mjs';

function Icon({name, size=20, className=''}) {
  const paths = {
    pen: <><path d="m4 15 12-12a2.1 2.1 0 0 1 3 0l2 2a2.1 2.1 0 0 1 0 3L9 20l-6 1zM14 5l5 5M4 15l5 5"/><path d="M14 21h7"/></>,
    paper: <><path d="M14 2.5H5.7a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h12.6a2 2 0 0 0 2-2v-11zM14 2.5v6h6.3M8 12.5h8M8 16.5h5.8M8 8.5h1.5"/></>,
    notes: <><path d="M4.5 3.5h15a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H10L4 21v-3.5a2 2 0 0 1-1.5-2v-10a2 2 0 0 1 2-2Z"/><path d="M7 8.5h10M7 12.5h6"/></>,
    tick: <path d="m4.5 12.5 5 5L20 6.7" strokeWidth="2.35"/>,
    arrow: <path d="M3 12h17m-6-6 6 6-6 6"/>,
    caution: <><path d="M10.3 4.7a1.95 1.95 0 0 1 3.4 0l8 13.2a1.97 1.97 0 0 1-1.7 3H4a1.97 1.97 0 0 1-1.7-3z"/><path d="M12 9v5M12 17v.1" strokeWidth="2.3"/></>,
    close: <path d="m6 6 12 12M18 6 6 18"/>,
    spinner: <path d="M21 12a9 9 0 1 1-9-9"/>,
    check: <><circle cx="12" cy="12" r="9.5"/><path d="m7.8 12.4 2.8 2.8 5.7-6.3"/></>,
    scan: <><path d="M3 8V5a2 2 0 0 1 2-2h3m8 0h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3M7 9h10M7 13h9M7 17h5"/></>,
  };
  return <svg className={'icon '+className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function Masthead({preview, busy, disabled, onRun}) {
  return <header className="masthead">
    <svg className="engraving" viewBox="0 0 960 90" fill="none" preserveAspectRatio="none" aria-hidden="true">
      {Array.from({length:19},(_,i)=><path key={i} d={'M0 '+(112 + i*3)+' C 235 '+(111-i*5)+' 302 '+(-67+i*7)+' 530 '+(13+i*5)+' S 763 '+(131-i*4)+' 982 '+(12-i*6)} stroke="currentColor" strokeWidth=".85"/>)}
    </svg>
    <div className="bar">
      <h1>
        <svg viewBox="0 0 44 40" width="42" height="40" fill="none" aria-hidden="true">
          <path d="M1 9c7.6 0 14.3 2.7 20 7.8V38C15.4 33.7 8.8 31.4 1 31Z" fill="#54b295"/>
          <path d="M23 16.8C28.7 11.7 35.4 9 43 9v22c-7.8.4-14.4 2.7-20 7Z" fill="#d1f5df"/>
          <path d="M6 2c5.7.9 10.7 3.4 15 7.3v20.5c-4.7-4.2-9.7-6.6-15-7.4Z" fill="#f5fff9"/>
          <path d="M38 2c-5.7.9-10.7 3.4-15 7.3v20.5c4.7-4.2 9.7-6.6 15-7.4Z" fill="#80deb0"/>
        </svg>
        <span>校閲<span className="latin">AI</span></span>
      </h1>
      <div className="run-area">
        {preview && <span className="preview">サンプル原稿</span>}
        <button className="run" onClick={onRun} disabled={disabled} aria-busy={busy}>
          <Icon name={busy?'spinner':'pen'} className={busy?'spin':''} size={18}/>
          {busy?'校閲中…':'校閲する'}
        </button>
      </div>
    </div>
  </header>;
}

function Difference({item}) {
  return <div className="diff">
    <span className="from">{item.original}</span>
    {item.correction !== null && <>
      <Icon name="arrow" size={19}/>
      <strong>{item.correction === '' ? '削除' : item.correction}</strong>
    </>}
  </div>;
}

function ReviewDialog({item, onDismiss, onApprove}) {
  const dialog = useRef(null);
  const [manual,setManual] = useState('');
  const [error,setError] = useState('');
  const missing = item.correction === null;
  useEffect(()=>{
    const el = dialog.current;
    el.showModal();
    el.querySelector('.cancel').focus();
    return ()=>{ el.close(); };
  },[]);
  function submit(){
    const message=onApprove(manual);
    if(message) setError(message);
  }
  return <dialog className="confirm" ref={dialog} aria-labelledby="dialog-title" aria-describedby="explain"
    onCancel={e=>{e.preventDefault();onDismiss();}}>
    <div className="confirm-head">
      <div className="attention"><Icon name="caution" size={21}/></div>
      <h2 id="dialog-title">修正内容の確認</h2>
      <button className="close" aria-label="閉じる" onClick={onDismiss}><Icon name="close"/></button>
    </div>
    <p id="explain">{missing?'具体的な訂正案がありません。確認した表現を入力してください。':'要確認の指摘です。次の内容で原稿を修正しますか？'}</p>
    <div className="confirm-content">
      <Difference item={item}/>
      {missing && <label className="manual">修正後の表現
        <textarea rows={2} value={manual} onChange={e=>{setManual(e.target.value);setError('');}} placeholder="確認した内容を入力" spellCheck={false}/>
      </label>}
      <p>{item.reason}</p>
    </div>
    {error && <p role="alert" className="inline-error">{error}</p>}
    <div className="confirm-actions">
      <button className="cancel" onClick={onDismiss}>キャンセル</button>
      <button className="approve" onClick={submit} disabled={missing && (!manual.trim() || manual===item.original)}>
        <Icon name="tick" size={16}/>修正を反映
      </button>
    </div>
  </dialog>;
}

// Measure only the original text in a non-interactive layer. Marks are empty
// rectangles. Suggestions are never injected into the editable document.
function MarkedText({text, items, selected, onChange, onFocusItem, editorRef, jump}) {
  const meter = useRef(null);
  const plane = useRef(null);
  const [rects,setRects]=useState([]);
  function sync() {
    const el=editorRef.current;
    if (plane.current && el) plane.current.style.transform='translate('+(-el.scrollLeft)+'px,'+(-el.scrollTop)+'px)';
  }
  useLayoutEffect(()=>{
    const el=editorRef.current, shadow=meter.current;
    let disposed=false;
    function measure(){
      if (disposed) return;
      sync();
      if(!text || !items.length || !shadow.firstChild || !el.clientWidth) { setRects([]);return; }
      shadow.style.width=el.clientWidth+'px';
      const base=shadow.getBoundingClientRect();
      const range=document.createRange();
      const font=parseFloat(getComputedStyle(el).fontSize);
      const positions=[];
      for(const item of items) {
        if (!located(text,item)) continue;
        range.setStart(shadow.firstChild,item.start);
        range.setEnd(shadow.firstChild,item.end);
        for(const r of range.getClientRects()) {
          if (r.width<=0 || r.height<=0) continue;
          positions.push({key:item.key, question:item.needsReview, left:r.left-base.left-1.75,
            top:r.top-base.top + r.height/2 - font*.43, width:r.width+3.5, height:font*1.08});
        }
      }
      setRects(positions);
    }
    measure();
    const observer=new ResizeObserver(measure);
    observer.observe(el);
    document.fonts?.ready.then(measure);
    return ()=>{disposed=true;observer.disconnect();};
  },[text,items,editorRef]);

  useLayoutEffect(()=>{
    if (!jump || jump.key!==selected) return;
    const el=editorRef.current;
    const rect=rects.find(r=>r.key===jump.key);
    if (!rect) return;
    if (rect.top-el.scrollTop<10 || rect.top+rect.height-el.scrollTop>el.clientHeight-10) {
      el.scrollTop=Math.max(0,rect.top-el.clientHeight*.35);
      sync();
    }
  },[jump,selected,rects,editorRef]);

  function hit(event) {
    const el=editorRef.current;
    if (el.selectionStart!==el.selectionEnd) return;
    const box=el.getBoundingClientRect();
    const x=event.clientX-box.left+el.scrollLeft;
    const y=event.clientY-box.top+el.scrollTop;
    const rect=rects.find(r=>x>=r.left && x<=r.left+r.width && y>=r.top-3 && y<=r.top+r.height+3);
    if (rect) onFocusItem(rect.key);
  }
  return <div className="field">
    <div className="overlays" aria-hidden="true">
      <div ref={meter} className="typeset measure">{text}</div>
      <div ref={plane} className="marks">
        {rects.map((r,i)=><span key={r.key+'-'+i} data-id={r.key}
          className={'mark'+(r.question?' question':'')+(r.key===selected?' current':'')}
          style={{left:r.left,top:r.top,width:r.width,height:r.height}}/>)}
      </div>
    </div>
    <textarea id="manuscript" className="typeset" ref={editorRef} aria-describedby="counter"
      aria-invalid={lengthOf(text)>LIMIT} spellCheck={false} autoCorrect="off" autoComplete="off" autoCapitalize="off"
      placeholder="校閲する文章を入力、または貼り付けてください。" value={text}
      onScroll={sync} onClick={hit} onChange={e=>onChange(e.target.value)}/>
  </div>;
}

function Finding({item, number, selected, onSelect, onEdit}) {
  const clickable=item.start!=null;
  const canEdit=clickable && item.correction!==item.original;
  const id='finding-'+item.key;
  return <article id={id} className={'finding'+(item.needsReview?' question':'')+(selected?' current':'')+(clickable?' linked':'')}
      onClick={()=>{if(clickable && window.getSelection()?.isCollapsed!==false) onSelect(item.key);}}>
    <div className="finding-head">
      <button className="jump" disabled={!clickable} aria-label={clickable?'指摘'+number+'の位置を原稿で確認':item.kind}
        aria-pressed={selected} onClick={e=>{e.stopPropagation();onSelect(item.key);}}>
        <span className="index">{number}</span>{item.kind}
      </button>
      {item.needsReview && <span className="flag"><Icon name="caution" size={14}/>要確認</span>}
    </div>
    <div className="suggestion">
      <Difference item={item}/>
      {canEdit && <button className="edit" onClick={e=>{e.stopPropagation();onEdit(item);}}>
        <Icon name="tick" size={16}/>修正
      </button>}
    </div>
    <p className="reason">{item.reason}</p>
    {!clickable && <p className="no-location">{item.overlap?'修正済みの範囲と重なっています。再度校閲してください。':'原稿内の位置を特定できません。原文を確認してください。'}</p>}
    {clickable && item.correction===null && <p className="no-location">訂正案なし。「修正」で確認した表現を入力できます。</p>}
  </article>;
}

function Empty({state, preview, error, tooLong}) {
  let icon='scan', title='校閲前です', detail='原稿を入力して「校閲する」を押すと、ここに訂正案と理由が表示されます。';
  if (state==='busy') {icon='spinner'; title='原稿を校閲しています';detail='結果が届くまでお待ちください。';}
  if (state==='edited') {
    title='原稿が編集されました';
    detail=preview?'この画面は表示例です。別の原稿はDify接続版で校閲できます。':'「校閲する」を押して、変更後の原稿を確認してください。';
  }
  if (state==='done') {icon='check';title='すべての修正を反映しました';detail='';}
  if (state==='clear') {icon='check';title='指摘はありませんでした';detail='';}
  if (error) {icon='caution';title='校閲できませんでした';detail=error;}
  if (tooLong) {icon='caution';title='10,000字を超えています';detail='原稿を分けて校閲してください。';}
  return <div className={'empty'+(icon==='caution'?' question':'')} role="status">
    <div className="empty-icon"><Icon name={icon} className={icon==='spinner'?'spin':''} size={29}/></div>
    <h3>{title}</h3>
    {detail && <p>{detail}</p>}
  </div>;
}

function initial(sample) {
  if(!sample) return {text:'',items:[],state:'start',selected:null};
  const items=decode(sample.text,sample.corrections);
  return {text:sample.text,items,state:'ready',selected:items[0]?.key??null};
}

export default function Editor({sample=null}) {
  const [draft,setDraft]=useState(()=>initial(sample));
  const {text,items,state,selected}=draft;
  const [error,setError]=useState('');
  const [confirm,setConfirm]=useState(null);
  const [jump,setJump]=useState(null);
  const editorRef=useRef(null);
  const side=useRef(null);
  const request=useRef(null);
  const size=lengthOf(text);
  const tooLong=size>LIMIT;
  const busy=state==='busy';
  const questions=items.filter(i=>i.needsReview).length;
  const disabled=busy || !text.trim() || tooLong || !!(sample && sample.text!==text);
  useEffect(()=>()=>request.current?.abort(),[]);

  function change(value) {
    if (text===value) return;
    request.current?.abort();
    request.current=null;
    setConfirm(null); setJump(null);setError('');
    if(sample && sample.text===value) setDraft(initial(sample));
    else setDraft({text:value,items:[],selected:null,state:(state==='start' && !sample || !value)?'start':'edited'});
  }

  function focusItem(key, fromText=false) {
    setDraft(d=>({...d,selected:key}));
    if (!fromText) {setJump({key});return;}
    setJump(null);
    const el=document.getElementById('finding-'+key);
    if(!el || !side.current) return;
    const card=el.getBoundingClientRect(),panel=side.current.getBoundingClientRect();
    if(card.top<panel.top+4 || card.bottom>panel.bottom-4)
      side.current.scrollTop+=card.top-panel.top-4;
  }

  function apply(item, options) {
    try {
      if(!items.includes(item)) throw Error('原稿が変更されました。再度校閲してください。');
      const updated=correct(text,items,item.key,options);
      const next=updated.items.find(t=>t.key>item.key && t.start!==null) ??
        updated.items.find(t=>t.start!==null);
      setDraft({...updated,state:updated.items.length?'ready':'done',selected:next?.key??null});
      setConfirm(null);
      setError('');
      setJump(null);
      return '';
    } catch (e) {
      if(!options?.approved)setError(e.message);
      return e.message;
    }
  }

  function edit(item) {
    if (item.needsReview) {
      focusItem(item.key);
      setConfirm(item);
    } else apply(item);
  }

  async function run() {
    if(disabled || request.current) return;
    setJump(null);setError('');
    if(sample) {
      setDraft(initial(sample)); side.current.scrollTop=0;editorRef.current.scrollTop=0;
      return;
    }
    const controller=new AbortController();
    request.current=controller;
    setDraft({text,items:[],state:'busy',selected:null});
    try {
      const response=await fetch('/api/proofread',{method:'POST', signal:controller.signal,
        headers:{'Content-Type':'application/json'},body:JSON.stringify({target_text:text})});
      const result=await response.json();
      if(request.current!==controller)return;
      if(!response.ok) {
        setError(result.error || '接続先とワークフローの公開状態を確認してください。');
        setDraft({text,items:[],state:'error',selected:null});
        return;
      }
      const rows=decode(text,result.corrections);
      editorRef.current.scrollTop=0; side.current.scrollTop=0;
      setDraft({text,items:rows,selected:rows[0]?.key??null,state:rows.length?'ready':'clear'});
    } catch {
      if(controller.signal.aborted || request.current!==controller)return;
      setError('接続状況と校閲結果の形式を確認して、もう一度お試しください。');
      setDraft({text,items:[],state:'error',selected:null});
    } finally { if (request.current===controller)request.current=null; }
  }

  return <div className="app">
    <Masthead preview={!!sample} busy={busy} disabled={disabled} onRun={run}/>
    <main className="workspace">
      <section className="paper" aria-label="原稿">
        <div className="paper-head">
          <h2><Icon name="paper" size={21}/><label htmlFor="manuscript">原稿</label></h2>
          <span id="counter" className={tooLong?'over':''}><b>{size.toLocaleString('ja-JP')}</b> / 10,000字</span>
        </div>
        <MarkedText text={text} items={items} selected={selected} editorRef={editorRef} jump={jump}
          onChange={change} onFocusItem={key=>focusItem(key,true)}/>
      </section>
      <aside className="sidebar" aria-labelledby="side-heading">
        <div className="side-head">
          <h2 id="side-heading"><Icon name="notes" size={21}/>指摘内容</h2>
          <div className="legend" aria-live="polite">
            {items.length>0 && <>
              <span className="key">修正候補 <b>{items.length-questions}</b></span>
              <span className="key question">要確認 <b>{questions}</b></span>
            </>}
          </div>
        </div>
        <div className="list" ref={side}>
          {items.length>0 && error && <p className="inline-error" role="alert">{error}</p>}
          {items.length>0 ? items.map((item,i)=><Finding key={item.key} item={item} number={String(i+1).padStart(2,'0')}
            selected={item.key===selected} onSelect={focusItem} onEdit={edit}/>) :
            <Empty state={state} preview={!!sample} error={error} tooLong={tooLong}/>}
        </div>
      </aside>
    </main>
    {confirm && <ReviewDialog item={confirm} onDismiss={()=>setConfirm(null)}
      onApprove={manual=>apply(confirm,{approved:true,manual})}/>}
  </div>;
}
