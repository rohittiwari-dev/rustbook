// Hash routing helpers. A search hit can target a section ('d3') or example ('e1') inside a lesson:
// the element id is parked here and scrolled to once the lesson has rendered.
let pendingAnchor = null;
export const anchorId = (lessonId, anchor) => `s-${lessonId}-${anchor}`;
export const readHash = () => decodeURIComponent((location.hash || '').slice(1));
export const setPendingAnchor = (id) => { pendingAnchor = id; };
export const takePendingAnchor = () => { const t = pendingAnchor; pendingAnchor = null; return t; };
export function scrollToAnchor(id) {
  const el = document.getElementById(id);
  if (!el) return false;
  el.scrollIntoView({ block: 'start' });
  el.classList.remove('flash');
  void el.offsetWidth; // restart the animation
  el.classList.add('flash');
  return true;
}
