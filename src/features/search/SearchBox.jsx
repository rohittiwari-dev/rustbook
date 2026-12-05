import React from 'react';

export function SearchBox({ s }) {
  return (
    <label className="search">
      <span className="sr">Search lessons, sections and code</span>
      <input ref={s.inputRef} type="search" placeholder="Search: borrow, Vec, ?, trait…  ( / )" value={s.q}
        onChange={(e) => s.setQ(e.target.value)} onKeyDown={s.onKeyDown}
        role="combobox" aria-expanded={!!s.results} aria-controls="search-results" aria-autocomplete="list"
        aria-activedescendant={s.results && s.results[s.sel] ? 'hit-' + s.sel : undefined} />
    </label>
  );
}
