// One question at a time, shown by the ConfirmDialog that App mounts. Unlike
// window.confirm, the page keeps running, so read fresh state after the answer.
let question = null;
let count = 0;
const listeners = new Set();

function show(next) {
  question = next;
  listeners.forEach(listener => listener());
}

export const pending = () => question;
export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Resolves true only when the person picks the action. A newer question cancels an open one. */
export function ask(options) {
  answer(false);
  return new Promise(resolve => show({ ...options, id: ++count, resolve }));
}

/** Answers the open question, or only the one with this id. */
export function answer(yes, id = question?.id) {
  const answered = question;
  if (!answered || answered.id !== id) return;
  show(null);
  answered.resolve(yes);
}
