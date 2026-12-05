import React from 'react';

export function ThemeToggle({ theme, setTheme }) {
  return (
    <div className="mode" role="group" aria-label="Theme">
      <button className={theme === 'light' ? 'on' : ''} onClick={() => setTheme('light')} aria-pressed={theme === 'light'}>☀<span className="mode-label"> Paper</span></button>
      <button className={theme === 'dark' ? 'on' : ''} onClick={() => setTheme('dark')} aria-pressed={theme === 'dark'}>☾<span className="mode-label"> Chalk</span></button>
    </div>
  );
}
