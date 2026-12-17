// The published feed changes only when a commit lands, so re-read it on a timer
// instead of waiting for a manual reload.
export const refreshMinutes = 5;
export const refreshMs = (minutes = refreshMinutes) => minutes * 60 * 1000;

// A hidden tab would fetch data nobody is looking at; it refreshes when it becomes visible.
export const canPoll = (visibilityState) => visibilityState === 'visible';

export function startAutoRefresh(tick, {
  minutes = refreshMinutes,
  visibility = () => document.visibilityState,
  schedule = setInterval,
  cancel = clearInterval,
} = {}) {
  const id = schedule(() => { if (canPoll(visibility())) tick(); }, refreshMs(minutes));
  return () => cancel(id);
}
