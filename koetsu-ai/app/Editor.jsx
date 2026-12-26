'use client';

import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {LIMIT, lengthOf, decode, correct, located} from '../lib/review.mjs';
import {emptyHistory, remember, step} from '../lib/history.mjs';

function Icon({name, size=20, className=''}) {
  const paths = {
    pen: <><path d="m4 15 12-12a2.1 2.1 0 0 1 3 0l2 2a2.1 2.1 0 0 1 0 3L9 20l-6 1zM14 5l5 5M4 15l5 5"/><path d="M14 21h7"/></>,
    paper: <><path d="M14 2.5H5.7a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h12.6a2 2 0 0 0 2-2v-11zM14 2.5v6h6.3M8 12.5h8M8 16.5h5.8M8 8.5h1.5"/></>,
    notes: <><path d="M4.5 3.5h15a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H10L4 21v-3.5a2 2 0 0 1-1.5-2v-10a2 2 0 0 1 2-2Z"/><path d="M7 8.5h10M7 12.5h6"/></>,
    tick: <path d="m4.5 12.5 5 5L20 6.7" strokeWidth="2.35"/>,
    arrow: <path d="M3 12h17m-6-6 6 6-6 6"/>,
    undo: <path d="M9 5 3.5 10.5 9 16m-5.5-5.5H14a6.5 6.5 0 0 1 6.5 6.5v1.5"/>,
    redo: <path d="m15 5 5.5 5.5L15 16m5.5-5.5H10A6.5 6.5 0 0 0 3.5 17v1.5"/>,
    caution: <><path d="M10.3 4.7a1.95 1.95 0 0 1 3.4 0l8 13.2a1.97 1.97 0 0 1-1.7 3H4a1.97 1.97 0 0 1-1.7-3z"/><path d="M12 9v5M12 17v.1" strokeWidth="2.3"/></>,
    close: <path d="m6 6 12 12M18 6 6 18"/>,
    check: <><circle cx="12" cy="12" r="9.5"/><path d="m7.8 12.4 2.8 2.8 5.7-6.3"/></>,
    scan: <><path d="M3 8V5a2 2 0 0 1 2-2h3m8 0h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3M7 9h10M7 13h9M7 17h5"/></>,
  };
  return <svg className={'icon '+className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function Book() {
  return <svg viewBox="0 0 44 40" width="42" height="40" fill="none" aria-hidden="true">
    <path d="M1 9c7.6 0 14.3 2.7 20 7.8V38C15.4 33.7 8.8 31.4 1 31Z" fill="#61b7fe"/>
    <path d="M23 16.8C28.7 11.7 35.4 9 43 9v22c-7.8.4-14.4 2.7-20 7Z" fill="#d9edff"/>
    <path d="M6 2c5.7.9 10.7 3.4 15 7.3v20.5c-4.7-4.2-9.7-6.6-15-7.4Z" fill="#ffffff"/>
    <path d="M38 2c-5.7.9-10.7 3.4-15 7.3v20.5c4.7-4.2 9.7-6.6 15-7.4Z" fill="#96d5ff"/>
  </svg>;
}

function Brand() {
  return <h1><Book/><span>校閲<span className="latin">AI</span></span></h1>;
}

function Engraving() {
  return <svg className="engraving" viewBox="0 0 960 90" fill="none" preserveAspectRatio="none" aria-hidden="true">
    {Array.from({length:19},(_,i)=><path key={i} d={'M0 '+(112 + i*3)+' C 235 '+(111-i*5)+' 302 '+(-67+i*7)+' 530 '+(13+i*5)+' S 763 '+(131-i*4)+' 982 '+(12-i*6)} stroke="currentColor" strokeWidth=".85"/>)}
  </svg>;
}

function Spinner() {
  return <span aria-hidden="true" className="loading-ring"/>;
}

export function Login({enabled=true,onUnlock}) {
  const [error,setError]=useState('');
  const [pending,setPending]=useState(false);
  const field=useRef(null);
  async function submit(event) {
    event.preventDefault();
    if (!enabled || pending || !field.current?.value) return;
    const body=JSON.stringify({password:field.current.value});
    field.current.value='';
    setPending(true);
    setError('');
    try {
      const response=await fetch('/api/session',{method:'POST',credentials:'same-origin',
        headers:{'Content-Type':'application/json'},cache:'no-store',body});
      const result=await response.json();
      if(!response.ok || !result.expires) {
        setError(result.error || 'ログインできませんでした。');
        setPending(false);
        return;
      }
      if (onUnlock) onUnlock(result.expires);
      else window.location.replace('/');
    } catch {
      setError('接続を確認して、もう一度お試しください。');
      setPending(false);
    }
  }
  return <main className="entrance">
    <section className="access-card">
      <header className="masthead"><Engraving/><Brand/></header>
      <div className="access-body">
        <h2>{onUnlock?'再ログイン':'ログイン'}</h2>
        {!enabled ? <p role="alert">ログインの設定が完了していません。管理者にお問い合わせください。</p> :
          <form method="post" action="/api/session" onSubmit={submit}>
            {onUnlock && <p>ログインの有効期限が切れました。再ログインすると原稿に戻ります。</p>}
            <label htmlFor="login-pass">パスワード</label>
            <div className="pass-wrap">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                <rect x="4.5" y="10" width="15" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3M12 14v3"/>
              </svg>
              <input id="login-pass" type="password" autoComplete="current-password" ref={field}
                placeholder="パスワードを入力" maxLength={128} required readOnly={pending}
                onInput={()=>setError('')}/>
            </div>
            {error && <p className="access-error" role="alert">{error}</p>}
            <button type="submit" className="login-button" disabled={pending} aria-busy={pending}>
              {pending?<><Spinner/>確認中…</>:<>ログイン<Icon name="arrow" size={18}/></>}
            </button>
          </form>}
      </div>
    </section>
  </main>;
}

function Masthead({preview,busy,disabled,onRun,onLogout,leaving}) {
  return <header className="masthead">
    <Engraving/>
    <div className="bar">
      <Brand/>
      <div className="run-area">
        {preview ? <span className="preview">サンプル原稿</span> :
          <button className="logout" aria-label="ログアウト" title="ログアウト" onClick={onLogout} disabled={leaving}>
            <svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5M15 7l5 5-5 5M20 12H9"/></svg>
            <span>ログアウト</span>
          </button>}
        <button className="run" onClick={onRun} disabled={disabled||leaving} aria-busy={busy}>
          {busy?<Spinner/>:<Icon name="pen" size={18}/>}
          {busy?'校閲中…':'校閲する'}
        </button>
      </div>
    </div>
  </header>;
}

function Difference({item}) {
  return <div className="diff">
    <span className={'from'+(item.needsReview?' review':'')}>{item.original}</span>
    {item.correction !== null && <>
      <Icon name="arrow" size={19}/>
      <strong>{item.correction === '' ? '削除' : item.correction}</strong>
    </>}
  </div>;
}

function HistoryButtons({history, disabled, onStep}) {
  return <div className="history" role="group" aria-label="原稿の編集履歴">
    <button type="button" disabled={disabled || !history.past.length}
      title="一つ前に戻す" aria-label="一つ前に戻す" aria-keyshortcuts="Control+Z Meta+Z"
      onMouseDown={e=>e.preventDefault()} onClick={()=>onStep('undo')}>
      <Icon name="undo" size={17}/><span>戻す</span>
    </button>
    <button type="button" disabled={disabled || !history.future.length}
      title="一つ後に進める" aria-label="一つ後に進める" aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z Control+Y"
      onMouseDown={e=>e.preventDefault()} onClick={()=>onStep('redo')}>
      <Icon name="redo" size={17}/><span>進める</span>
    </button>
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
function MarkedText({text, items, selected, onChange, onCompositionStart, onCompositionEnd, onFocusItem, editorRef, jump}) {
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
      onCompositionStart={onCompositionStart} onCompositionEnd={onCompositionEnd}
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
    <div className="empty-icon">{icon==='spinner'?<Spinner/>:<Icon name={icon} size={29}/>}</div>
    <h3>{title}</h3>
    {detail && <p>{detail}</p>}
  </div>;
}

function initial(sample) {
  if(!sample) return {text:'',items:[],state:'start',selected:null};
  const items=decode(sample.text,sample.corrections);
  return {text:sample.text,items,state:'ready',selected:items[0]?.key??null};
}

export default function Editor({sample=null,expires=null}) {
  const [until,setUntil]=useState(expires);
  const [locked,setLocked]=useState(false);
  const [leaving,setLeaving]=useState(false);
  const [draft,setDraft]=useState(()=>initial(sample));
  const [history,setHistory]=useState(emptyHistory);
  const beforeInput=useRef(null);
  const composition=useRef(null);
  const restoring=useRef(null);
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

  function snapshot() {
    const el=editorRef.current;
    // An edit cancels a pending request. Undo must never restore a spinner.
    const stable = draft.beforeRun ?? (state==='error' ? {...draft,state:'edited'} : draft);
    return {
      draft:stable,
      start:el.selectionStart, end:el.selectionEnd, direction:el.selectionDirection,
      top:el.scrollTop, sideTop:side.current.scrollTop
    };
  }

  function commit(next, before) {
    setHistory(h=>remember(h,before));
    setDraft(next);
    setJump(null);
    setConfirm(null);
    setError('');
  }

  function move(direction) {
    if (locked || leaving || busy || confirm || composition.current) return;
    const result=step(history,snapshot(),direction);
    if (!result) return;
    beforeInput.current=null;
    restoring.current=result.target;
    setHistory(result.history);
    setDraft(result.target.draft);
    setJump(null);
    setError('');
  }

  useLayoutEffect(()=>{
    const target=restoring.current;
    if (!target || !editorRef.current) return;
    restoring.current=null;
    const el=editorRef.current;
    el.setSelectionRange(target.start,target.end,target.direction);
    el.scrollTop=target.top;
    side.current.scrollTop=target.sideTop;
  },[draft]);

  useEffect(()=>{
    if (!locked) return;
    composition.current=beforeInput.current=restoring.current=null;
    setHistory(emptyHistory());
  },[locked]);

  // Use the same history for keyboard shortcuts, the native Edit menu and
  // the two buttons. The confirmation dialog keeps its own text input history.
  useLayoutEffect(()=>{
    const el=editorRef.current;
    if (!el || confirm || leaving) return;
    function keydown(event) {
      if (event.defaultPrevented || event.isComposing || composition.current ||
          event.altKey || !(event.metaKey || event.ctrlKey)) return;
      const key=event.key.toLowerCase();
      if (key!=='z' && !(key==='y' && event.ctrlKey && !event.shiftKey)) return;
      event.preventDefault();
      move(key==='y' || event.shiftKey ? 'redo' : 'undo');
    }
    function before(event) {
      if (event.isComposing || composition.current) return;
      if (event.inputType==='historyUndo' || event.inputType==='historyRedo') {
        if (event.cancelable) {
          event.preventDefault();
          move(event.inputType==='historyUndo'?'undo':'redo');
        }
        return;
      }
      beforeInput.current=snapshot();
    }
    window.addEventListener('keydown',keydown);
    el.addEventListener('beforeinput',before);
    return ()=>{
      window.removeEventListener('keydown',keydown);
      el.removeEventListener('beforeinput',before);
    };
  });

  useEffect(()=>{
    if (sample || !until || locked) return;
    const limit=()=>{ if (Date.now()>=until) setLocked(true); };
    const timer=setTimeout(()=>setLocked(true),Math.max(0,until-Date.now()));
    const restore=e=>{ if(e.persisted) location.reload(); };
    window.addEventListener('pageshow',restore);
    document.addEventListener('visibilitychange',limit);
    const channel=typeof BroadcastChannel!=='undefined' ? new BroadcastChannel('koetsu-access') : null;
    if(channel)channel.onmessage=()=>window.location.replace('/');
    return ()=>{
      clearTimeout(timer);
      window.removeEventListener('pageshow',restore);
      document.removeEventListener('visibilitychange',limit);
      channel?.close();
    };
  },[until,sample,locked]);

  async function logout() {
    if(leaving) return;
    if(text && !window.confirm('ログアウトすると原稿が消えます。ログアウトしますか？'))return;
    setLeaving(true);
    try {
      const response=await fetch('/api/session',{method:'DELETE',credentials:'same-origin'});
      if(!response.ok)throw Error();
      request.current?.abort();
      if(typeof BroadcastChannel!=='undefined') {
        const channel=new BroadcastChannel('koetsu-access');
        channel.postMessage('logout');
        channel.close();
      }
      window.location.replace('/');
    } catch {
      setLeaving(false);
      window.alert('ログアウトできませんでした。接続を確認してもう一度お試しください。');
    }
  }

  function change(value, finish=false) {
    const composing=composition.current;
    if (finish) composition.current=null;
    if (!composing && text===value) return;
    const before=composing || beforeInput.current || snapshot();
    beforeInput.current=null;
    request.current?.abort();
    request.current=null;
    const next=sample && sample.text===value ? initial(sample) :
      {text:value,items:[],selected:null,state:(before.draft.state==='start' && !sample || !value)?'start':'edited'};
    // Commit a Japanese IME conversion once, without saving intermediate kana.
    if (composing && !finish) {
      setJump(null);setError('');
      setDraft(next);
    } else if (before.draft.text===value) {
      setDraft(before.draft);
    } else commit(next,before);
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
      commit({...updated,state:updated.items.length?'ready':'done',selected:next?.key??null},snapshot());
      return '';
    } catch (e) {
      if(!options?.approved)setError(e.message);
      return e.message;
    }
  }

  function edit(item) {
    if (item.needsReview || item.correction===null) {
      focusItem(item.key);
      setConfirm(item);
    } else apply(item);
  }

  async function run() {
    if(disabled || request.current) return;
    setJump(null);setError('');
    const controller=new AbortController();
    request.current=controller;
    setDraft({text,items:[],state:'busy',selected:null,beforeRun:draft});
    try {
      if(sample) {
        // Only the offline example simulates the wait. The real workflow has no artificial delay.
        await new Promise(resolve=>setTimeout(resolve,2250));
        if (controller.signal.aborted || request.current!==controller) return;
        side.current.scrollTop=0;
        editorRef.current.scrollTop=0;
        setDraft(initial(sample));
        return;
      }
      const response=await fetch('/api/proofread',{method:'POST', signal:controller.signal,
        headers:{'Content-Type':'application/json'},body:JSON.stringify({target_text:text})});
      const result=await response.json();
      if(request.current!==controller)return;
      if(response.status===401) {
        setDraft({text,items:[],state:'edited',selected:null});
        setLocked(true);
        return;
      }
      if(!response.ok) {
        setError(result.error || '接続先とワークフローの公開状態を確認してください。');
        setDraft({text,items:[],state:'error',selected:null});
        return;
      }
      const rows=decode(text,result.corrections);
      if(editorRef.current)editorRef.current.scrollTop=0; if(side.current)side.current.scrollTop=0;
      setDraft({text,items:rows,selected:rows[0]?.key??null,state:rows.length?'ready':'clear'});
    } catch {
      if(controller.signal.aborted || request.current!==controller)return;
      setError('接続状況と校閲結果の形式を確認して、もう一度お試しください。');
      setDraft({text,items:[],state:'error',selected:null});
    } finally { if (request.current===controller)request.current=null; }
  }

  if (locked) return <Login onUnlock={next=>{setUntil(next);setLocked(false);}}/>;
  return <div className="app">
    <Masthead preview={!!sample} busy={busy} disabled={disabled} onRun={run} onLogout={logout} leaving={leaving}/>
    <main className="workspace">
      <section className="paper" aria-label="原稿">
        <div className="paper-head">
          <h2><Icon name="paper" size={21}/><label htmlFor="manuscript">原稿</label></h2>
          <HistoryButtons history={history} disabled={busy || leaving} onStep={move}/>
          <span id="counter" className={tooLong?'over':''}><b>{size.toLocaleString('ja-JP')}</b> / 10,000字</span>
        </div>
        <MarkedText text={text} items={items} selected={selected} editorRef={editorRef} jump={jump}
          onCompositionStart={()=>{beforeInput.current=null;composition.current=snapshot();}}
          onCompositionEnd={e=>change(e.currentTarget.value,true)}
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
