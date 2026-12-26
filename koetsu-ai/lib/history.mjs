// A snapshot keeps the immutable draft together with the two scroll positions
// and selection. No manuscript history leaves this tab.
const limit = 100;

export function emptyHistory() {
  return {past:[], future:[]};
}

export function remember(history, before) {
  return {past:[...history.past.slice(1-limit), before], future:[]};
}

export function step(history, current, direction) {
  const from = direction==='undo' ? 'past' : 'future';
  const to = direction==='undo' ? 'future' : 'past';
  const target = history[from].at(-1);
  if (!target) return null;
  return {
    target,
    history:{[from]:history[from].slice(0,-1), [to]:[...history[to], current]}
  };
}
