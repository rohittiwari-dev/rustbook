import React from 'react';
import { Rich } from './Rich.jsx';

// Comparison tables in deep sections: { head: [...], rows: [[...], ...] }. Cells use the same Rich text as paragraphs.
export function Table({ t }) {
  return (
    <div className="tbl-wrap scroll">
      <table className="tbl">
        <thead><tr>{t.head.map((h, i) => <th key={i} scope="col"><Rich text={h} /></th>)}</tr></thead>
        <tbody>{t.rows.map((r, i) => <tr key={i}>{r.map((c, j) => (j === 0 ? <th key={j} scope="row"><Rich text={c} /></th> : <td key={j}><Rich text={c} /></td>))}</tr>)}</tbody>
      </table>
    </div>
  );
}
