/** Repeats `load` only while the tab is on screen, and once when the visitor comes back to it. */
export function pollWhileVisible(load: () => void, everyMs: number) {
  const run = () => {
    if (!document.hidden) load();
  };
  const t = setInterval(run, everyMs);
  document.addEventListener('visibilitychange', run);
  return () => {
    clearInterval(t);
    document.removeEventListener('visibilitychange', run);
  };
}
