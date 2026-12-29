'use client';

import {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {LIMIT, lengthOf, markRuns} from '../lib/review.mjs';
import {newDraft,reviewed,filtered,neighbor,accept,skip,editText,revert,reversible,sessionNotice} from '../lib/workspace.mjs';
import {emptyHistory, remember, step} from '../lib/history.mjs';

function Icon({name, size=20, className=''}) {
  const paths = {
    up: <path d="M12 20V4m-7 7 7-7 7 7"/>,
    clock: <path d="M3 12a9 9 0 1 0 2-5.65L3 8m0-5v5h5m4-1v5l3.5 2.5"/>,
    pen: <><path d="m4 15 12-12a2.1 2.1 0 0 1 3 0l2 2a2.1 2.1 0 0 1 0 3L9 20l-6 1zM14 5l5 5M4 15l5 5"/><path d="M14 21h7"/></>,
    paper: <><path d="M14 2.5H5.7a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h12.6a2 2 0 0 0 2-2v-11zM14 2.5v6h6.3M8 12.5h8M8 16.5h5.8M8 8.5h1.5"/></>,
    notes: <><path d="M4.5 3.5h15a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H10L4 21v-3.5a2 2 0 0 1-1.5-2v-10a2 2 0 0 1 2-2Z"/><path d="M7 8.5h10M7 12.5h6"/></>,
    tick: <path d="m4.5 12.5 5 5L20 6.7" strokeWidth="2.35"/>,
    arrow: <path d="M3 12h17m-6-6 6 6-6 6"/>,
    undo: <path d="M9 5 3.5 10.5 9 16m-5.5-5.5H14a6.5 6.5 0 0 1 6.5 6.5v1.5"/>,
    redo: <path d="m15 5 5.5 5.5L15 16m5.5-5.5H10A6.5 6.5 0 0 0 3.5 17v1.5"/>,
    copy: <><path d="M4 17H3.7A1.7 1.7 0 0 1 2 15.3V3.7A1.7 1.7 0 0 1 3.7 2h9.6A1.7 1.7 0 0 1 15 3.7V4"/><rect x="7" y="6.5" width="13" height="15.5" rx="1.7"/></>,
    trash: <path fill="currentColor" stroke="none" d="M9.4 2.5h5.2l1 1.5H20v2H4V4h4.4l1-1.5ZM5.9 7.5h12.2l-.7 12.1a2 2 0 0 1-2 1.9H8.6a2 2 0 0 1-2-1.9l-.7-12.1Z"/>,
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

function Masthead({preview,busy,disabled,onRun,onLogout,leaving,scale,onScale}) {
  return <header className="masthead">
    <Engraving/>
    <div className="bar">
      <Brand/>
      <div className="run-area">
        <FontScale value={scale} onChange={onScale}/>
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

function FontScale({value,onChange}) {
  return <div className="font-scale" role="group" aria-label="原稿の文字サイズ">
    <span>文字サイズ</span>
    <div>
      {['小','中','大'].map((label,i)=><button key={label} type="button"
        aria-label={'文字サイズ '+label} title={'原稿の文字サイズを「'+label+'」に変更'}
        aria-pressed={value===i} onClick={()=>onChange(i)}>{label}</button>)}
    </div>
  </div>;
}

// Preserve a visible highlight across changes to line wrapping. If the
// user has scrolled elsewhere, keep their place instead of jumping back.
function readingPosition(field) {
  const mark=field.querySelector('mark.current');
  const rect=mark?.getClientRects()[0];
  const box=field.getBoundingClientRect();
  const visible=rect && rect.top>=box.top && rect.bottom<=box.bottom;
  const ratio=field.scrollTop/Math.max(1,field.scrollHeight-field.clientHeight);
  return ()=>{
    if (!field.isConnected) return;
    const after=visible && mark.getClientRects()[0];
    if (after) {
      if (after.top<box.top || after.bottom>box.bottom || ratio>0)
        field.scrollTop+=after.top-rect.top;
    } else field.scrollTop=ratio*(field.scrollHeight-field.clientHeight);
  };
}

function Splitter({fieldRef}) {
  const drag=useRef(null);
  const handle=useRef(null);
  const [percent,setPercent]=useState(34);
  function bounds(node) {
    const paper=node.previousElementSibling.getBoundingClientRect();
    const sidebar=node.nextElementSibling.getBoundingClientRect();
    const room=paper.width+sidebar.width;
    const style=getComputedStyle(node.parentElement);
    const min=parseFloat(style.getPropertyValue('--min-side'));
    const max=room-parseFloat(style.getPropertyValue('--min-paper'));
    return {room,min,max,width:sidebar.width};
  }
  useEffect(()=>{
    const node=handle.current;
    const observer=new ResizeObserver(()=>{
      if (!node.clientWidth) return;
      const {room,width}=bounds(node);
      setPercent(Math.round(100*width/room));
    });
    observer.observe(node.nextElementSibling);
    observer.observe(node.parentElement);
    return ()=>observer.disconnect();
  },[]);
  function resize(node,width,restore=readingPosition(fieldRef.current)) {
    const {min,max}=bounds(node);
    node.parentElement.style.setProperty('--side-size',Math.round(Math.max(min,Math.min(width,max)))+'px');
    restore();
  }
  return <div className="splitter" ref={handle} role="separator" aria-orientation="vertical"
    aria-label="指摘欄の幅" aria-controls="findings" aria-valuenow={percent} aria-valuetext={percent+'%'}
    title="ドラッグで指摘欄の幅を調整" tabIndex={0}
    onPointerDown={e=>{
      if (!e.isPrimary || e.button!==0) return;
      e.preventDefault();
      const node=e.currentTarget;
      const {width}=bounds(node);
      drag.current={id:e.pointerId,x:e.clientX,width,restore:readingPosition(fieldRef.current)};
      node.setPointerCapture(e.pointerId);
      node.classList.add('dragging');
    }}
    onPointerMove={e=>{
      const start=drag.current;
      if (start?.id===e.pointerId) resize(e.currentTarget,start.width+start.x-e.clientX,start.restore);
    }}
    onLostPointerCapture={e=>{
      if (drag.current?.id!==e.pointerId) return;
      drag.current=null;
      e.currentTarget.classList.remove('dragging');
    }}
    onKeyDown={e=>{
      if (!['ArrowLeft','ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      const {width}=bounds(e.currentTarget);
      resize(e.currentTarget,width+(e.key==='ArrowLeft'?16:-16));
    }}>
    <span/>
  </div>;
}

function ReviewTools({draft,filter,onFilter,visible,active,onNavigate,showChanges,onPanel}) {
  const {items,changes,total}=draft;
  const checked=total-items.length;
  const questions=items.filter(item=>item.needsReview).length;
  const filters=[['all','すべて',items.length],['regular','修正候補',items.length-questions],['review','要確認',questions]];
  const index=visible.findIndex(item=>item.key===active);
  return <div className="review-tools">
    <div className="side-head">
      <h2 id="side-heading"><button type="button" aria-pressed={!showChanges} onClick={()=>onPanel(false)}>
        <Icon name="notes" size={20}/>指摘内容
      </button></h2>
      <button className="ledger-toggle" type="button" aria-pressed={showChanges}
        onClick={()=>onPanel(!showChanges)}>
        <Icon name="clock" size={16}/>修正履歴 <b>{changes.length}</b>
      </button>
    </div>
    {!showChanges && total>0 && <>
      <div className="progress-row">
        <span aria-live="polite"><b>{checked}</b> / {total} 件確認済み</span>
        <progress value={checked} max={total} aria-label="校閲の進捗"/>
      </div>
      <div className="review-bar">
        <div className="filters" role="group" aria-label="指摘の絞り込み">
          {filters.map(([id,label,count])=><button type="button" key={id} className={id}
            aria-pressed={filter===id} onClick={()=>onFilter(id)}>{label}<b>{count}</b></button>)}
        </div>
        <div className="navigate" role="group" aria-label="指摘間の移動">
          {[-1,1].map(dir=>{
            const label=dir<0?'前の指摘':'次の指摘';
            return <button type="button" key={dir} aria-label={label}
              title={label+(index>=0?'（現在 '+(index+1)+' / '+visible.length+'）':'')}
              disabled={!visible.length} onClick={()=>onNavigate(dir)}>
              <Icon name="up" size={16}/>
            </button>;
          })}
        </div>
      </div>
    </>}
    {!showChanges && draft.edited && items.length>0 && <p className="edited-note">
      {draft.removed>0 && '編集箇所の指摘を'+draft.removed+'件除外しました。'}変更箇所は再校閲してください。
    </p>}
  </div>;
}

function ChangeList({draft,onRevert}) {
  if (!draft.changes.length) return <div className="empty">
    <div className="empty-icon"><Icon name="clock" size={27}/></div>
    <h3>修正履歴はありません</h3>
    <p>「修正」で反映した内容をここで確認できます。</p>
  </div>;
  return draft.changes.map((entry,index)=>{
    const safe=reversible(draft.text,entry);
    return <article className="finding ledger-item" key={draft.changes.length-index}>
      <div className="finding-head">
        <span className="change-kind">{entry.item.kind}{entry.previous?' ・ 前回以前':''}</span>
        <button className="dismiss" type="button" disabled={!safe} onClick={()=>onRevert(entry)}>
          <Icon name="undo" size={15}/>取り消す
        </button>
      </div>
      <Difference item={{...entry.item,correction:entry.replacement}}/>
      {!safe && <p className="no-location">この箇所は再編集されたため、個別に取り消せません。</p>}
    </article>;
  });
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

async function copyManuscript(text) {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
  // Some local HTML viewers only support copying a selection.
  const field=document.createElement('textarea');
  field.value=text;
  field.readOnly=true;
  field.style.cssText='position:fixed;inset:0 auto auto 0;opacity:0;pointer-events:none';
  const previous=document.activeElement;
  document.body.appendChild(field);
  try {
    field.focus({preventScroll:true});
    field.select();
    if (!document.execCommand('copy')) throw Error('Copy unavailable');
  } finally {
    field.remove();
    previous?.focus({preventScroll:true});
  }
}

function ManuscriptButtons({text, busy, leaving, onClear}) {
  const [notice,setNotice]=useState('');
  const attempt=useRef(0);
  const timer=useRef(null);
  useEffect(()=>{
    setNotice('');
    return ()=>{attempt.current++;clearTimeout(timer.current);};
  },[text]);

  async function copy() {
    const id=++attempt.current;
    clearTimeout(timer.current);
    let result;
    try {
      await copyManuscript(text);
      result='copied';
    } catch {
      result='failed';
    }
    if (attempt.current!==id) return;
    setNotice(result);
    timer.current=setTimeout(()=>setNotice(''),result==='copied'?1800:5000);
  }
  return <div className="manuscript-actions" role="group" aria-label="原稿の操作">
    <button type="button" className="copy-text" title="全文コピー" aria-label="全文コピー"
      disabled={!text || leaving} onClick={copy}>
      <Icon name={notice==='copied'?'tick':'copy'} size={21}/>
    </button>
    <button type="button" className="clear-text" title="全文削除" aria-label="全文削除"
      disabled={!text || busy || leaving} aria-haspopup="dialog" onClick={onClear}>
      <Icon name="trash" size={20}/>
    </button>
    <span className={'copy-status '+notice} role="status" aria-atomic="true">
      {notice==='copied'?'全文をコピーしました':notice==='failed'?'コピーできませんでした。原稿を全選択して手動でコピーしてください。':''}
    </span>
  </div>;
}

function useConfirmationDialog() {
  const dialog = useRef(null);
  useEffect(()=>{
    const el = dialog.current;
    el.showModal();
    el.querySelector('.cancel').focus();
    return ()=>{ el.close(); };
  },[]);
  return dialog;
}

function ClearDialog({onDismiss, onApprove}) {
  const dialog=useConfirmationDialog();
  return <dialog className="confirm clear-dialog" ref={dialog} aria-labelledby="clear-title" aria-describedby="clear-detail"
    onCancel={e=>{e.preventDefault();onDismiss();}}>
    <div className="confirm-head">
      <div className="attention"><Icon name="trash" size={21}/></div>
      <h2 id="clear-title">原稿を全文削除しますか？</h2>
    </div>
    <p id="clear-detail">指摘とマーカーも消えます。削除後は「戻す」で復元できます。</p>
    <div className="confirm-actions">
      <button type="button" className="cancel" onClick={onDismiss}>キャンセル</button>
      <button type="button" className="approve" onClick={onApprove}>削除する</button>
    </div>
  </dialog>;
}

function ReviewDialog({item, onDismiss, onApprove}) {
  const dialog=useConfirmationDialog();
  const [manual,setManual] = useState('');
  const [error,setError] = useState('');
  const missing = item.correction === null;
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

// The visible text and its marks are laid out inline, inside one native
// scroll container. Only the original is rendered. The textarea handles
// selection, copy, editing and IME. No scroll events or pixel mirrors.
function MarkedText({text, items, selected, onChange, onCompositionStart, onCompositionEnd, onFocusItem, editorRef, fieldRef, jump}) {
  const reading=useRef(null);
  const afterInput=useRef(null);
  const runs=useMemo(()=>markRuns(text,items,selected),[text,items,selected]);
  const annotated=runs.some(run=>run.item);

  // The sheet can grow after the browser has scrolled the old input into
  // view. Reveal only the caret of an actual edit, never a history restore.
  useLayoutEffect(()=>{
    const offset=afterInput.current;
    afterInput.current=null;
    const field=fieldRef.current;
    if (offset==null || field.scrollHeight<=field.clientHeight) return;
    if (offset>=text.length) {
      field.scrollTop=field.scrollHeight;
      return;
    }
    const walker=document.createTreeWalker(reading.current,NodeFilter.SHOW_TEXT);
    let node=walker.nextNode(), local=offset;
    while (node && local>node.length) { local-=node.length; node=walker.nextNode(); }
    if (!node) return;
    const range=document.createRange();
    range.setStart(node,local);
    range.collapse(true);
    const caret=range.getBoundingClientRect();
    const box=field.getBoundingClientRect();
    if (!caret.height) return;
    if (caret.bottom>box.bottom-8) field.scrollTop+=caret.bottom-box.bottom+8;
    else if (caret.top<box.top+8) field.scrollTop+=caret.top-box.top-8;
  },[text,annotated,fieldRef]);

  useLayoutEffect(()=>{
    if (!jump || jump.fromText || jump.key!==selected) return;
    const field=fieldRef.current;
    const node=reading.current.querySelector('[data-id="'+jump.key+'"]');
    const rect=node?.getClientRects()[0];
    if (!rect) return;
    const box=field.getBoundingClientRect();
    if (rect.top<box.top+10 || rect.bottom>box.bottom-10) {
      field.scrollTop+=rect.top-box.top-field.clientHeight*.35;
    }
  },[jump,selected,fieldRef]);

  function hit(event) {
    const el=editorRef.current;
    if (!annotated || el.selectionStart!==el.selectionEnd) return;
    for(const node of reading.current.querySelectorAll('[data-id]')) {
      for(const rect of node.getClientRects()) {
        if (event.clientX>=rect.left && event.clientX<=rect.right &&
            event.clientY>=rect.top-3 && event.clientY<=rect.bottom+3) {
          onFocusItem(Number(node.dataset.id));
          return;
        }
      }
    }
  }

  return <div className="field" ref={fieldRef}>
    <div className={'sheet'+(annotated?' annotated':'')}>
      <div ref={reading} className="typeset reading" aria-hidden="true">
        {runs.map(({start,end,item})=>{
          const portion=text.slice(start,end);
          if (!item) return portion;
          return <mark key={start} data-id={item.key}
            className={'mark'+(item.needsReview?' question':'')+(item.key===selected?' current':'')}>{portion}</mark>;
        })}
        {(!text || text.endsWith('\n')) && <br/>}
      </div>
      <textarea id="manuscript" className="typeset" ref={editorRef} aria-describedby="counter" rows={1}
        aria-invalid={lengthOf(text)>LIMIT} spellCheck={false} autoCorrect="off" autoComplete="off" autoCapitalize="off"
        placeholder="校閲する文章を入力、または貼り付けてください。" value={text}
        onCompositionStart={onCompositionStart} onCompositionEnd={onCompositionEnd}
        onClick={hit} onChange={e=>{
          afterInput.current=e.currentTarget.selectionEnd;
          onChange(e.currentTarget.value);
        }}/>
    </div>
  </div>;
}

function Finding({item, number, selected, onSelect, onEdit, onDismiss}) {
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
      <div className="finding-actions">
        <button type="button" className="dismiss" onClick={e=>{e.stopPropagation();onDismiss(item);}}>修正不要</button>
        {canEdit && <button type="button" className="edit" onClick={e=>{e.stopPropagation();onEdit(item);}}>
          <Icon name="tick" size={16}/>修正
        </button>}
      </div>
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
  if (state==='done') {icon='check';title='すべての指摘を確認しました';detail='';}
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
  return sample ? reviewed(sample.text,sample.corrections) : newDraft();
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
  const [minutes,setMinutes]=useState(null);
  const [scale,setScale]=useState(1);
  const [filter,setFilter]=useState('all');
  const [showChanges,setShowChanges]=useState(false);
  const exiting=useRef(false);
  const [jump,setJump]=useState(null);
  const editorRef=useRef(null);
  const fieldRef=useRef(null);
  const side=useRef(null);
  const request=useRef(null);
  const size=lengthOf(text);
  const tooLong=size>LIMIT;
  const busy=state==='busy';
  const visible=useMemo(()=>filtered(items,filter),[items,filter]);
  const active=visible.find(i=>i.key===selected)?.key??visible[0]?.key??null;
  const hasWork=!!text && (!sample || sample.text!==text || draft.total!==items.length);
  const disabled=busy || !text.trim() || tooLong || !!(sample && sample.text!==text);
  useEffect(()=>()=>request.current?.abort(),[]);

  function changeScale(next) {
    if (next===scale) return;
    const restore=readingPosition(fieldRef.current);
    setScale(next);
    requestAnimationFrame(restore);
  }

  function snapshot() {
    const el=editorRef.current;
    // An edit cancels a pending request. Undo must never restore a spinner.
    const stable=draft.beforeRun ?? draft;
    return {
      draft:stable,filter,showChanges,
      start:el.selectionStart, end:el.selectionEnd, direction:el.selectionDirection,
      top:fieldRef.current.scrollTop, sideTop:side.current.scrollTop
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
    setFilter(result.target.filter);
    setShowChanges(result.target.showChanges);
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
    fieldRef.current.scrollTop=target.top;
    side.current.scrollTop=target.sideTop;
  },[draft]);

  useEffect(()=>{
    if (!locked) return;
    composition.current=beforeInput.current=restoring.current=null;
    setHistory(emptyHistory());
    setConfirm(null);
    setMinutes(null);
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
      beforeInput.current={...snapshot(),inputType:event.inputType};
    }
    window.addEventListener('keydown',keydown);
    el.addEventListener('beforeinput',before);
    return ()=>{
      window.removeEventListener('keydown',keydown);
      el.removeEventListener('beforeinput',before);
    };
  });

  useEffect(()=>{
    if (!hasWork) return;
    function warn(event) {
      if (exiting.current) return;
      event.preventDefault();
      event.returnValue=true;
    }
    window.addEventListener('beforeunload',warn);
    return ()=>window.removeEventListener('beforeunload',warn);
  },[hasWork]);

  useEffect(()=>{
    if (sample || !until || locked) return;
    let timer;
    function checkTime() {
      clearTimeout(timer);
      const {minutes,wait}=sessionNotice(until,Date.now());
      if (minutes===0) { setLocked(true); return; }
      setMinutes(minutes);
      timer=setTimeout(checkTime,wait);
    }
    checkTime();
    const restore=e=>{
      if (e.persisted) { exiting.current=true; location.reload(); }
    };
    window.addEventListener('pageshow',restore);
    document.addEventListener('visibilitychange',checkTime);
    const channel=typeof BroadcastChannel!=='undefined' ? new BroadcastChannel('koetsu-access') : null;
    if(channel)channel.onmessage=()=>{exiting.current=true;window.location.replace('/');};
    return ()=>{
      clearTimeout(timer);
      window.removeEventListener('pageshow',restore);
      document.removeEventListener('visibilitychange',checkTime);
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
      exiting.current=true;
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
    const selection=composing || beforeInput.current;
    const before=selection || snapshot();
    beforeInput.current=null;
    request.current?.abort();
    request.current=null;
    const next=editText(before.draft,value,selection || undefined);
    if (next.state==='start' && (!composing || finish)) { setFilter('all'); setShowChanges(false); }
    // Commit a Japanese IME conversion once, without saving intermediate kana.
    if (composing && !finish) {
      setJump(null);setError('');
      setDraft(next);
    } else if (before.draft.text===value) {
      setDraft(before.draft);
    } else commit(next,before);
  }

  function clearManuscript() {
    if (!text || busy || leaving) return;
    beforeInput.current=composition.current=null;
    commit(newDraft(),snapshot());
    setFilter('all');setShowChanges(false);
    requestAnimationFrame(()=>editorRef.current?.focus({preventScroll:true}));
  }

  useLayoutEffect(()=>{
    if (!jump || showChanges || !side.current) return;
    const el=document.getElementById('finding-'+jump.key);
    if (!el) return;
    const card=el.getBoundingClientRect(),panel=side.current.getBoundingClientRect();
    if (card.top<panel.top+4 || card.bottom>panel.bottom-4)
      side.current.scrollTop+=card.top-panel.top-4;
  },[jump,showChanges]);

  function focusItem(key, fromText=false) {
    if (showChanges) {
      setShowChanges(false);
      if (!visible.some(i=>i.key===key)) setFilter('all');
    }
    setDraft(d=>({...d,selected:key}));
    setJump({key,fromText});
  }

  function chooseFilter(next) {
    setFilter(next);
    const rows=filtered(items,next);
    const target=rows.find(i=>i.key===active)??rows[0];
    if (target) focusItem(target.key);
    else setJump(null);
  }

  function switchPanel(historyOpen) {
    setShowChanges(historyOpen);
    if (side.current) side.current.scrollTop=0;
    setJump(!historyOpen && active!=null ? {key:active} : null);
  }

  function resolve(next) {
    commit(next,snapshot());
    if (next.selected!=null) setJump({key:next.selected});
  }

  function apply(item, options) {
    try {
      resolve(accept(draft,item,options,filter));
      return '';
    } catch (e) {
      if(!options?.approved)setError(e.message);
      return e.message;
    }
  }

  function dismiss(item) {
    if (items.includes(item)) resolve(skip(draft,item.key,filter));
  }

  function undoChange(entry) {
    try {
      const next=revert(draft,entry);
      commit(next,snapshot());
      if (!entry.previous) {
        setShowChanges(false);
        if (!filtered(next.items,filter).some(i=>i.key===entry.item.key)) setFilter('all');
        setJump({key:entry.item.key});
      }
    } catch(e) { setError(e.message); }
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
    setShowChanges(false);
    setDraft({...newDraft(text),state:'busy',beforeRun:draft});
    try {
      if(sample) {
        // Only the offline example simulates the wait. The real workflow has no artificial delay.
        await new Promise(resolve=>setTimeout(resolve,2250));
        if (controller.signal.aborted || request.current!==controller) return;
        if(side.current)side.current.scrollTop=0;
        if(fieldRef.current)fieldRef.current.scrollTop=0;
        setFilter('all');
        setDraft(reviewed(text,sample.corrections,draft.changes));
        setHistory(h=>({...h,future:[]}));
        return;
      }
      const response=await fetch('/api/proofread',{method:'POST', signal:controller.signal,
        headers:{'Content-Type':'application/json'},body:JSON.stringify({target_text:text})});
      const result=await response.json();
      if(request.current!==controller)return;
      if(response.status===401) {
        setDraft(draft);
        setLocked(true);
        return;
      }
      if(!response.ok) {
        setError(result.error || '接続先とワークフローの公開状態を確認してください。');
        setDraft(draft);
        return;
      }
      const next=reviewed(text,result.corrections,draft.changes);
      if(fieldRef.current)fieldRef.current.scrollTop=0; if(side.current)side.current.scrollTop=0;
      setFilter('all');
      setDraft(next);
      setHistory(h=>({...h,future:[]}));
    } catch {
      if(controller.signal.aborted || request.current!==controller)return;
      setError('接続状況と校閲結果の形式を確認して、もう一度お試しください。');
      setDraft(draft);
    } finally { if (request.current===controller)request.current=null; }
  }

  if (locked) return <Login onUnlock={next=>{setUntil(next);setLocked(false);}}/>;
  return <div className="app">
    <Masthead preview={!!sample} busy={busy} disabled={disabled} onRun={run} onLogout={logout} leaving={leaving} scale={scale} onScale={changeScale}/>
    {minutes>0 && <div className="expiry-notice" role="status">
      <Icon name="clock" size={16}/>ログイン期限まで残り{minutes}分です。再ログイン後もこのタブで作業を続けられます。
    </div>}
    <main className="workspace">
      <section className="paper" data-scale={scale} aria-label="原稿">
        <div className="paper-head">
          <h2><Icon name="paper" size={21}/><label htmlFor="manuscript">原稿</label></h2>
          <HistoryButtons history={history} disabled={busy || leaving} onStep={move}/>
          <span id="counter" className={tooLong?'over':''}><b>{size.toLocaleString('ja-JP')}</b> / 10,000字</span>
          <ManuscriptButtons text={text} busy={busy} leaving={leaving} onClear={()=>setConfirm('clear')}/>
        </div>
        <MarkedText text={text} items={showChanges?items:visible} selected={showChanges?null:active} editorRef={editorRef} fieldRef={fieldRef} jump={jump}
          onCompositionStart={()=>{beforeInput.current=null;composition.current=snapshot();}}
          onCompositionEnd={e=>change(e.currentTarget.value,true)}
          onChange={change} onFocusItem={key=>focusItem(key,true)}/>
      </section>
      <Splitter fieldRef={fieldRef}/>
      <aside className="sidebar" id="findings" aria-label="校閲結果">
        {busy ? <div className="side-head"><h2><Icon name="notes"/>指摘内容</h2></div> :
          <ReviewTools draft={draft} filter={filter} onFilter={chooseFilter} active={active} visible={visible}
            onNavigate={dir=>{const next=neighbor(visible,active,dir);if(next)focusItem(next.key);}}
            showChanges={showChanges} onPanel={switchPanel}/>}
        <div className="list" ref={side}>
          {(items.length>0 || showChanges) && (error || tooLong) &&
            <p className="inline-error" role="alert">{error || '10,000字を超えています。原稿を分けてください。'}</p>}
          {showChanges ? <ChangeList draft={draft} onRevert={undoChange}/> :
            visible.length ? visible.map(item=><Finding key={item.key} item={item} number={String(item.key+1).padStart(2,'0')}
              selected={item.key===active} onSelect={focusItem} onEdit={edit} onDismiss={dismiss}/>) :
            items.length ? <div className="empty" role="status">
              <h3>{filter==='review'?'要確認の指摘':'修正候補'}はありません</h3>
              <button className="show-all" onClick={()=>chooseFilter('all')}>すべての指摘を見る</button>
            </div> : <Empty state={state} preview={!!sample} error={error} tooLong={tooLong}/>}
        </div>
      </aside>
    </main>
    {confirm==='clear' ? <ClearDialog onDismiss={()=>setConfirm(null)} onApprove={clearManuscript}/> :
      confirm && <ReviewDialog item={confirm} onDismiss={()=>setConfirm(null)}
      onApprove={manual=>apply(confirm,{approved:true,manual})}/>}
  </div>;
}
