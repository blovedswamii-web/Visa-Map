import { useEffect, useState } from 'react';
import type { Profile } from '../lib/types';
import { RULES } from '../lib/rules';
import { countryName, flag } from '../lib/countries';
import { parseRequirement, STATUS_LABEL } from '../lib/status';

interface Change { date: string; passport: string; destination: string; from: string | null; to: string | null }
interface Props { profile: Profile; today: string; onSelect: (c: string) => void }

const label = (raw: string | null) => {
  if (raw === null) return 'removed';
  const r = parseRequirement(raw);
  return STATUS_LABEL[r.status] + (r.days ? ` (${r.days} d)` : '');
};
const addDays = (d: string, n: number) => new Date(Date.parse(d) + n * 86_400_000).toISOString().slice(0, 10);

export function ChangesView({ profile, today, onSelect }: Props) {
  const [changes, setChanges] = useState<Change[] | null>(null);
  useEffect(() => {
    fetch('./data/changelog.json').then((r) => r.json()).then((c) => setChanges(c.changes)).catch(() => setChanges([]));
  }, []);

  const mine = (changes ?? []).filter((c) => profile.passports.includes(c.passport));
  const soon = addDays(today, 60);
  const expiring = [...RULES.overrides, ...RULES.rules]
    .filter((r) => r.validUntil && r.validUntil >= today && r.validUntil <= soon)
    .sort((a, b) => a.validUntil!.localeCompare(b.validUntil!));
  const corrections = RULES.overrides.filter((o) => profile.passports.includes(o.passport));

  return (
    <div className="changes">
      <section>
        <h3>Ending soon (next 60 days)</h3>
        {expiring.length === 0 ? <p className="hint">Nothing ends soon.</p> : (
          <ul>
            {expiring.map((r) => (
              <li key={r.id}>
                <strong>{r.validUntil}</strong> — {'passport' in r ? `${countryName(r.passport)} passport → ${countryName(r.destination)}` : r.id.replace(/-/g, ' ')}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h3>Recent changes we added by hand for your passports</h3>
        {corrections.length === 0 ? <p className="hint">None.</p> : (
          <ul>
            {corrections.map((o) => (
              <li key={o.id}>
                <button className="link" onClick={() => onSelect(o.destination)}>{flag(o.destination)} {countryName(o.destination)}</button>: {STATUS_LABEL[o.requirement.status]}
                {o.requirement.days ? ` (${o.requirement.days} d)` : ''}{o.validFrom ? ` since ${o.validFrom}` : ''}{o.validUntil ? `, until ${o.validUntil}` : ''}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h3>Changes found by the daily data check</h3>
        {changes === null ? <p className="hint">Loading…</p> : mine.length === 0 ? (
          <p className="hint">No changes for your passports since the app started tracking. The data is checked every day.</p>
        ) : (
          <ul>
            {mine.slice(0, 200).map((c, i) => (
              <li key={i}>
                <span className="hint">{c.date}</span>{' '}
                <button className="link" onClick={() => onSelect(c.destination)}>{flag(c.destination)} {countryName(c.destination)}</button>
                {' '}({countryName(c.passport)} passport): {label(c.from)} → <strong>{label(c.to)}</strong>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
