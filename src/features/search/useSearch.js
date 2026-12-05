import { useEffect, useMemo, useRef, useState } from 'react';
import { LESSONS } from '../../content/index.js';
import { buildIndex, search } from '../../lib/search.js';

const INDEX = buildIndex(LESSONS);

// Search box state: query, ranked results, keyboard selection, and the global Ctrl/⌘+K and “/” shortcuts.
export function useSearch({ open, onFocusRequest }) {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const inputRef = useRef(null);
  const results = useMemo(() => (q.trim() ? search(INDEX, q) : null), [q]);
  useEffect(() => { setSel(0); }, [q]);

  const focusSearch = () => {
    onFocusRequest?.();
    requestAnimationFrame(() => { inputRef.current?.focus(); inputRef.current?.select(); });
  };
  useEffect(() => {
    const on = (e) => {
      const t = e.target;
      const typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); focusSearch(); }
      else if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); focusSearch(); }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);

  const onKeyDown = (e) => {
    if (!results) { if (e.key === 'Escape') e.currentTarget.blur(); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel((i) => Math.min(i + 1, results.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((i) => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter' && results[sel]) { e.preventDefault(); open(results[sel]); }
    else if (e.key === 'Escape') { e.preventDefault(); setQ(''); }
  };
  return { q, setQ, sel, setSel, results, inputRef, focusSearch, onKeyDown };
}
