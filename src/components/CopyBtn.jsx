import React, { useState } from 'react';

export function CopyBtn({ text, label = 'Copy' }) {
  const [done, setDone] = useState(false);
  const go = async () => {
    try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1400); } catch { /* clipboard refused */ }
  };
  return <button className="btn ghost sm" onClick={go}>{done ? 'Copied ✓' : label}</button>;
}
