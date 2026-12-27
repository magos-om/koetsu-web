// The Dify workflow returns code-point offsets (Python). Browser selections use UTF-16.
export const LIMIT = 10000;
export const lengthOf = s => Array.from(s).length;
const types = Object.freeze({
  typo: '誤字', missing_character: '脱字', extra_character: '余分な文字',
  wrong_conversion: '誤変換', notation_error: '表記の誤り',
  notation_inconsistency: '表記ゆれ', word_usage_error: '語句の誤用',
  grammar_error: '文法', punctuation_error: '句読点', appellation_error: '呼称・敬称',
  internal_inconsistency: '本文内の不整合', calculation_error: '計算の誤り',
  fact_check: '事実確認', inappropriate_expression: '表現上の注意'
});
const badOutput = () => new Error('校閲結果の形式を確認してください。');

export function validateCorrections(corrections) {
  if (!Array.isArray(corrections)) throw badOutput();
  return corrections.map(raw => {
    const {id, start_index, end_index, original, correction, status, type, category, reason} = raw ?? {};
    if (typeof original !== 'string' || !original || typeof type !== 'string' ||
        !Object.hasOwn(types, type) || typeof category !== 'string' || !Number.isInteger(id) ||
        typeof reason !== 'string' || !(correction === null || typeof correction === 'string') ||
        !['confirmed', 'needs_review'].includes(status) ||
        !((Number.isInteger(start_index) && Number.isInteger(end_index)) ||
          (start_index === null && end_index === null))) throw badOutput();
    return {id, start_index, end_index, original, correction, status, type, category, reason};
  });
}

export function decode(text, incoming) {
  const offsets = [0];
  for (const ch of text) offsets.push(offsets.at(-1) + ch.length);
  return validateCorrections(incoming).map((item,key) => {
    const {start_index: a, end_index: b, original, correction, status, type, reason} = item;
    const valid = a !== null && a >= 0 && a < b && b < offsets.length &&
      text.slice(offsets[a],offsets[b]) === original;
    return {
      key, original, correction, status, kind: types[type], reason,
      start: valid ? offsets[a] : null, end: valid ? offsets[b] : null,
      needsReview: status === 'needs_review'
    };
  });
}

export function located(text, item) {
  return item?.start != null && item.start >= 0 && item.end <= text.length &&
    text.slice(item.start,item.end) === item.original;
}

// Partition the original string at finding boundaries. A selected finding
// takes precedence in an overlap. Every character is rendered exactly once.
export function markRuns(text, items, selected) {
  const edges=[];
  for (const item of items) {
    if (!located(text,item)) continue;
    edges.push({at:item.start,item,open:true},{at:item.end,item,open:false});
  }
  edges.sort((a,b)=>a.at-b.at);
  const active=new Map(), runs=[];
  let offset=0;
  for (const {at,item,open} of edges) {
    if (at>offset) {
      runs.push({start:offset,end:at,item:active.get(selected) ?? active.values().next().value});
      offset=at;
    }
    if (open) active.set(item.key,item);
    else active.delete(item.key);
  }
  if (offset<text.length) runs.push({start:offset,end:text.length});
  return runs;
}

// Resolve just this occurrence, including findings that have no known offset.
export function dismissFinding(draft, key) {
  const items=draft.items.filter(t=>t.key!==key);
  if (items.length===draft.items.length) return draft;
  const next=items.find(t=>t.key===draft.selected) ??
    items.find(t=>t.key>key && t.start!==null) ?? items.find(t=>t.start!==null);
  return {...draft,items,selected:next?.key??null,state:items.length?'ready':'done'};
}

// Validate again at commit time. An empty string from Dify means "delete";
// null means that Dify did not supply a replacement at all.
export function correct(text, items, key, {approved = false, manual} = {}) {
  const item = items.find(t => t.key === key);
  if (!located(text,item)) throw Error('原文と指摘の位置が一致しません。再度校閲してください。');
  if ((item.status !== 'confirmed' || item.correction === null) && !approved)
    throw Error('修正前に内容を確認してください。');
  const replacement = item.correction === null ? manual : item.correction;
  if (typeof replacement !== 'string' || (item.correction === null && !replacement.trim()))
    throw Error('確認した修正内容を入力してください。');
  const inserted = replacement.replace(/\r\n?/g,'\n');
  if (inserted === item.original) throw Error('原文と修正内容が同じです。');
  const {start, end} = item;
  const updated = text.slice(0,start) + inserted + text.slice(end);
  if (lengthOf(updated) > LIMIT) throw Error('修正すると10,000字を超えます。原稿を分けてください。');
  const delta = inserted.length - (end-start);
  const remaining = items.filter(other => other.key !== key).map(other => {
    if (other.start === null || other.end <= start) return other;
    if (other.start >= end) {
      return {...other, start: other.start+delta, end: other.end+delta};
    }
    // Preserve the explanation for overlapping findings but never guess a new location.
    return {...other, start:null, end:null, overlap:true};
  });
  return {text:updated, items:remaining};
}
