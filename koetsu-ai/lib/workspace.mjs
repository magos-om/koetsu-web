import {correct, decode, dismissFinding, lengthOf, LIMIT, located} from './review.mjs';

export function newDraft(text='') {
  return {text, items:[], changes:[], selected:null, state:'start', total:0, edited:false, removed:0};
}

export function reviewed(text, corrections, changes=[]) {
  // Use reading order, with findings without a verified position at the end.
  const items=decode(text,corrections)
    .sort((a,b)=>(a.start??Infinity)-(b.start??Infinity))
    .map((item,key)=>({...item,key}));
  return {...newDraft(text),items,total:items.length,selected:items[0]?.key??null,
    changes:changes.map(c=>({...c,previous:true,overlaps:[]})),
    state:items.length?'ready':'clear'};
}

export function filtered(items,filter) {
  return filter==='all' ? items : items.filter(i=>i.needsReview===(filter==='review'));
}

export function neighbor(items,key,step) {
  const index=items.findIndex(i=>i.key===key);
  if (index<0) return step>0 ? items[0] : items.at(-1);
  return items[(index+step+items.length)%items.length];
}

function advance(next,key,filter) {
  const visible=filtered(next.items,filter);
  const selected=visible.find(i=>i.key===next.selected) ??
    visible.find(i=>i.key>key) ?? visible[0];
  return {...next,selected:selected?.key??null,
    state:next.items.length?'ready':next.edited?'edited':'done'};
}

export function skip(draft,key,filter='all') {
  return advance(dismissFinding(draft,key),key,filter);
}

// All ranges below are half-open UTF-16 offsets, like textarea selections.
// Prefer the actual input selection over a textual diff (e.g. deleting the
// first of two identical words). Verify that both untouched sides match.
export function editBounds(old,text,selection={}) {
  const delta=text.length-old.length;
  function fits(a,b) {
    return Number.isInteger(a) && Number.isInteger(b) && a>=0 && b>=a && b<=old.length &&
      b+delta>=a && text.startsWith(old.slice(0,a)) && text.endsWith(old.slice(b));
  }
  const {start,end,inputType=''}=selection;
  if (fits(start,end)) return {start,end,delta};
  if (start===end && delta<0) {
    const from=inputType.endsWith('Forward') ? start : start+delta;
    if (fits(from,from-delta)) return {start:from,end:from-delta,delta};
  }
  // Some IME, autocorrect and accessibility edits have no beforeinput range.
  // Keep only unambiguous outer spans when several matches are possible.
  let left=0,right=0;
  const max=Math.min(old.length,text.length);
  while (left<max && old[left]===text[left]) left++;
  while (right<max && old[old.length-1-right]===text[text.length-1-right]) right++;
  return {start:Math.min(left,max-right),end:old.length-Math.min(right,max-left),delta};
}

function shift(range,{start,end,delta}) {
  if (range.start==null) return range;
  if (range.start===range.end && range.start===start && start===end) return null;
  if (range.end<=start) return range;
  if (range.start>=end)
    return delta ? {...range,start:range.start+delta,end:range.end+delta} : range;
  return null;
}

function moveChanges(changes,edit,restoring=null) {
  return changes.map(c=>{
    // Adjacent deletions can share an insertion point. Their original
    // reading order disambiguates the position when restoring either one.
    if (restoring && !c.previous && !restoring.previous && edit.start===edit.end &&
        c.start===edit.start && c.start===c.end) {
      return c.item.key<restoring.item.key ? c :
        {...c,start:c.start+edit.delta,end:c.end+edit.delta};
    }
    return shift(c,edit) ?? {...c,start:null,end:null};
  });
}

function remaining(text,items,edit) {
  const kept=[];
  for (const item of items) {
    const updated=shift(item,edit);
    if (updated && (updated.start==null || located(text,updated))) kept.push(updated);
  }
  return kept;
}

export function editText(draft,text,selection) {
  if (text===draft.text) return draft;
  if (!text || draft.state==='start') return newDraft(text);
  const edit=editBounds(draft.text,text,selection);
  if (edit.start===0 && edit.end===draft.text.length) return newDraft(text);
  const items=remaining(text,draft.items,edit);
  const lost=draft.items.length-items.length;
  return {...draft,text,items,changes:moveChanges(draft.changes,edit),
    total:draft.total-lost,removed:draft.removed+lost,edited:true,
    selected:items.find(i=>i.key===draft.selected)?.key??items[0]?.key??null,
    state:items.length?'ready':'edited'};
}

export function accept(draft,item,options,filter='all') {
  if (!draft.items.includes(item)) throw Error('原稿が変更されました。再度校閲してください。');
  const {text,items}=correct(draft.text,draft.items,item.key,options);
  const delta=text.length-draft.text.length;
  const {start,end}=item;
  const overlaps=draft.items.filter(i=>i!==item && i.start!=null && i.start<end && i.end>start);
  const change={item,start,end:end+delta,replacement:text.slice(start,end+delta),overlaps};
  return advance({...draft,text,items,selected:null,
    changes:[change,...moveChanges(draft.changes,{start,end,delta})]},item.key,filter);
}

export function reversible(text,change) {
  return change.start!=null && change.start>=0 && change.end<=text.length &&
    text.slice(change.start,change.end)===change.replacement;
}

export function revert(draft,change) {
  if (!draft.changes.includes(change) || !reversible(draft.text,change))
    throw Error('この箇所は再編集されているため、個別に取り消せません。');
  const {start,end,item,previous}=change;
  const text=draft.text.slice(0,start)+item.original+draft.text.slice(end);
  if (lengthOf(text)>LIMIT) throw Error('取り消すと10,000字を超えます。原稿を分けてください。');
  const edit={start,end,delta:text.length-draft.text.length};
  const changes=moveChanges(draft.changes.filter(c=>c!==change),edit,change);
  const items=remaining(text,draft.items,edit);
  const lost=draft.items.length-items.length;
  if (!previous) {
    items.push({...item,start,end:start+item.original.length});
    // Restore only still-pending, previously overlapping annotations; never
    // bring back a dismissed item or search for a different matching word.
    for (const other of change.overlaps) {
      const index=items.findIndex(i=>i.key===other.key && i.overlap);
      const offset=start-item.start;
      const candidate={...other,start:other.start+offset,end:other.end+offset};
      if (index>=0 && located(text,candidate)) items[index]=candidate;
    }
    items.sort((a,b)=>a.key-b.key);
  }
  return {...draft,text,items,changes,total:draft.total-lost,removed:draft.removed+lost,
    edited:draft.edited || !!previous,selected:previous ? items[0]?.key??null : item.key,
    state:items.length?'ready':'edited'};
}

export function sessionNotice(until,now) {
  const left=until-now;
  const minutes=Math.ceil(left/60000);
  if (left<=0) return {minutes:0,wait:0};
  return minutes>10 ? {minutes:null,wait:left-600000} :
    {minutes,wait:left-(minutes-1)*60000};
}
