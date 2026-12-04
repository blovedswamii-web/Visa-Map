import { useState } from 'react';
import type { Result } from '../lib/types';
import { categoryOf } from '../lib/engine';
import { CATEGORIES, CATEGORY_LABEL } from '../lib/status';
import { countryName, flag } from '../lib/countries';

const isUncertain = (r: Result) => r.best.via.kind === 'permit' && r.best.via.rule.confidence === 'uncertain';

interface Props { results: Map<string, Result>; onSelect: (c: string) => void; enabled: boolean }

export function ListView({ results, onSelect, enabled }: Props) {
  const [q, setQ] = useState('');
  if (!enabled) return <p className="hint">Add a passport to see the list.</p>;
  const all = [...results.values()]
    .filter((r) => countryName(r.destination).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => countryName(a.destination).localeCompare(countryName(b.destination)));
  return (
    <div className="list">
      <input type="search" placeholder="Search countries…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search countries" />
      {CATEGORIES.map((c) => {
        const rows = all.filter((r) => categoryOf(r.best) === c);
        if (!rows.length) return null;
        return (
          <section key={c}>
            <h3><svg width="14" height="14" aria-hidden="true"><rect width="14" height="14" rx="3" className={`fill-${c}`} /></svg> {CATEGORY_LABEL[c]} ({rows.length})</h3>
            <ul className="country-list">
              {rows.map((r) => (
                <li key={r.destination}>
                  <button onClick={() => onSelect(r.destination)}>
                    <span>{flag(r.destination)} {countryName(r.destination)}</span>
                    <span className="days">{isUncertain(r) && <span title="Sources disagree — check before travel">⚠ </span>}{r.best.days ? `${r.best.days} d` : ''}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
