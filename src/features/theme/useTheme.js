import { useEffect, useState } from 'react';
import { store } from '../../lib/storage.js';

// Paper (light) or Chalk (dark). The saved choice wins; otherwise the host page’s data-theme, otherwise the OS setting.
// Until you pick one, the site follows the OS setting live.
function initialTheme() {
  const saved = store.get('rs-mode', null);
  if (saved === 'light' || saved === 'dark') return saved;
  const host = document.documentElement.getAttribute('data-theme');
  if (host === 'light' || host === 'dark') return host;
  try { return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'; } catch { return 'light'; }
}

export function useTheme() {
  const [theme, setThemeState] = useState(initialTheme);
  useEffect(() => {
    const el = document.documentElement;
    el.setAttribute('data-mode', theme);
    el.style.colorScheme = theme;
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', theme === 'dark' ? '#1c2420' : '#fffefb');
  }, [theme]);
  useEffect(() => {
    let mq; try { mq = matchMedia('(prefers-color-scheme: dark)'); } catch { return undefined; }
    const on = (e) => { if (!store.get('rs-mode', null)) setThemeState(e.matches ? 'dark' : 'light'); };
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);
  const setTheme = (t) => { store.set('rs-mode', t); setThemeState(t); };
  return [theme, setTheme];
}
