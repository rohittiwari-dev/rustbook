import React from 'react';

/* ---------- hand-drawn doodles ---------- */
export const Wobble = () => (
  <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
    <filter id="wobble"><feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="3" /><feDisplacementMap in="SourceGraphic" scale="3" /></filter>
  </svg>
);

export function Crab({ size = 120, wave = false }) {
  return (
    <svg viewBox="0 0 200 140" width={size} height={size * 0.7} className={'crab' + (wave ? ' wave' : '')} aria-hidden="true">
      <g filter="url(#wobble)" stroke="var(--ink)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
        <g className="claw-l"><path d="M52 70 C30 60 24 40 30 26" fill="none" /><path d="M30 26 C14 22 10 6 26 4 C20 14 30 18 38 14 C40 24 36 28 30 26Z" fill="var(--rust)" /></g>
        <g className="claw-r"><path d="M148 70 C170 60 176 40 170 26" fill="none" /><path d="M170 26 C186 22 190 6 174 4 C180 14 170 18 162 14 C160 24 164 28 170 26Z" fill="var(--rust)" /></g>
        {[0, 1, 2].map((i) => <path key={'l' + i} d={`M${62 + i * 8} ${100 + i * 2} l-${22 - i * 3} ${18 - i * 2}`} fill="none" />)}
        {[0, 1, 2].map((i) => <path key={'r' + i} d={`M${138 - i * 8} ${100 + i * 2} l${22 - i * 3} ${18 - i * 2}`} fill="none" />)}
        <ellipse cx="100" cy="88" rx="56" ry="30" fill="var(--rust)" />
        <path d="M60 80 C80 70 120 70 140 80" fill="none" stroke="var(--rust-hi)" strokeWidth="4" />
        <path d="M86 62 L84 44 M114 62 L116 44" fill="none" />
        <circle cx="84" cy="40" r="7" fill="var(--paper)" /><circle cx="116" cy="40" r="7" fill="var(--paper)" />
        <circle cx="86" cy="41" r="2.5" fill="var(--ink)" stroke="none" /><circle cx="118" cy="41" r="2.5" fill="var(--ink)" stroke="none" />
        <path d="M90 96 Q100 104 110 96" fill="none" />
      </g>
    </svg>
  );
}

export function MoveDiagram() {
  return (
    <figure className="sketch-fig">
      <svg viewBox="0 0 520 210" role="img" aria-label="Diagram: after let b = a, b owns the heap data and a is crossed out">
        <g filter="url(#wobble)" stroke="var(--ink)" strokeWidth="2.5" fill="none" strokeLinecap="round">
          <rect x="20" y="20" width="130" height="60" rx="6" fill="var(--note)" />
          <rect x="20" y="110" width="130" height="60" rx="6" fill="var(--hl)" />
          <rect x="330" y="60" width="170" height="70" rx="6" fill="var(--card)" />
          <path d="M150 140 C210 150 250 110 326 98" strokeWidth="3" />
          <path d="M316 90 L328 97 L316 106" strokeWidth="3" />
          <path d="M150 50 C200 40 260 60 326 86" strokeDasharray="6 7" opacity=".5" />
          <path d="M44 34 L126 70 M126 34 L44 70" stroke="var(--bad)" strokeWidth="3.5" />
        </g>
        <g className="fig-text">
          <text x="85" y="56" textAnchor="middle">a</text>
          <text x="85" y="146" textAnchor="middle">b (owner)</text>
          <text x="415" y="92" textAnchor="middle">"crab"</text>
          <text x="415" y="116" textAnchor="middle" className="small">heap</text>
          <text x="415" y="196" textAnchor="middle" className="small">let b = a;  // moved</text>
        </g>
      </svg>
      <figcaption>After a move, only the new owner points at the data. The old name is crossed out by the compiler.</figcaption>
    </figure>
  );
}

export function BorrowDiagram() {
  return (
    <figure className="sketch-fig">
      <svg viewBox="0 0 520 200" role="img" aria-label="Diagram: many shared references OR one mutable reference">
        <g filter="url(#wobble)" stroke="var(--ink)" strokeWidth="2.5" fill="none" strokeLinecap="round">
          <rect x="18" y="20" width="230" height="160" rx="10" fill="var(--note)" />
          <rect x="272" y="20" width="230" height="160" rx="10" fill="var(--hl)" />
          <circle cx="133" cy="128" r="26" fill="var(--card)" />
          <circle cx="387" cy="128" r="26" fill="var(--card)" />
          {[60, 133, 206].map((x) => <path key={x} d={`M${x} 64 L${x === 133 ? 133 : (x + 133) / 2} 100`} />)}
          <path d="M387 64 L387 100" strokeWidth="4.5" />
        </g>
        <g className="fig-text">
          <text x="133" y="44" textAnchor="middle">many &amp;  ✓</text>
          {[60, 133, 206].map((x) => <text key={x} x={x} y="64" textAnchor="middle" className="small">&amp;r</text>)}
          <text x="133" y="134" textAnchor="middle" className="small">data</text>
          <text x="387" y="44" textAnchor="middle">one &amp;mut  ✓</text>
          <text x="387" y="64" textAnchor="middle" className="small">&amp;mut w</text>
          <text x="387" y="134" textAnchor="middle" className="small">data</text>
          <text x="260" y="114" textAnchor="middle" className="or">OR</text>
        </g>
      </svg>
      <figcaption>Readers share, writers work alone, and never both at the same moment.</figcaption>
    </figure>
  );
}

