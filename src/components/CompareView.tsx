import { useMemo } from 'react';
import type { PassportData, Profile, Result } from '../lib/types';
import { evaluateAll, categoryOf } from '../lib/engine';
import { RULES } from '../lib/rules';
import { RANK } from '../lib/status';
import { countryName, flag } from '../lib/countries';
import { headline } from './explain';

export interface CompareSettings { passport: string; mode: 'instead' | 'add'; keepDocs: boolean }

interface Props {
  settings: CompareSettings;
  onChange: (s: CompareSettings) => void;
  profile: Profile;
  results: Map<string, Result>;
  data: Record<string, PassportData>;
  destinations: string[];
  passports: string[];
  today: string;
  onSelect: (c: string) => void;
  enabled: boolean;
}

const HOME = new Set(['own', 'residence']);

const GROUPS: { label: string; test: (r: Result) => boolean }[] = [
  { label: 'Easy access (visa-free, on arrival or eTA)', test: (r) => ['visa-free', 'voa', 'eta'].includes(r.best.status) },
  { label: '· Visa-free', test: (r) => r.best.status === 'visa-free' },
  { label: '· Visa on arrival', test: (r) => r.best.status === 'voa' },
  { label: '· eTA', test: (r) => r.best.status === 'eta' },
  { label: 'e-Visa', test: (r) => r.best.status === 'e-visa' },
  { label: 'Visa required', test: (r) => r.best.status === 'visa-required' },
];

export function CompareView({ settings, onChange, profile, results, data, destinations, passports, today, onSelect, enabled }: Props) {
  const other: Profile | null = settings.passport
    ? {
        passports: settings.mode === 'add' ? [...new Set([...profile.passports, settings.passport])] : [settings.passport],
        docs: settings.keepDocs ? profile.docs : [],
        travelDate: profile.travelDate,
      }
    : null;
  const ready = !!other && other.passports.every((p) => data[p]);
  const otherResults = useMemo(
    () => (ready && other ? evaluateAll(destinations, other, data, RULES, today) : new Map<string, Result>()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, destinations, data, today, settings, profile],
  );

  if (!enabled) return <p className="hint">Add a passport first.</p>;
  const sorted = [...passports].sort((a, b) => countryName(a).localeCompare(countryName(b)));
  const count = (m: Map<string, Result>, test: (r: Result) => boolean) =>
    [...m.values()].filter((r) => !['own', 'residence'].includes(r.best.status) && test(r)).length;

  const diffs = ready
    ? destinations
        .map((d) => ({ d, a: results.get(d)!, b: otherResults.get(d)! }))
        .filter(({ a, b }) => a && b && RANK[a.best.status] !== RANK[b.best.status] && a.best.status !== 'unknown' && b.best.status !== 'unknown'
          && !(HOME.has(a.best.status) && HOME.has(b.best.status)))
        .sort((x, y) => countryName(x.d).localeCompare(countryName(y.d)))
    : [];
  const better = diffs.filter(({ a, b }) => RANK[b.best.status] > RANK[a.best.status]);
  const worse = diffs.filter(({ a, b }) => RANK[b.best.status] < RANK[a.best.status]);
  const name = settings.passport ? countryName(settings.passport) : '';
  const otherTitle = settings.mode === 'add' ? `You + ${name} passport` : `${name} passport`;

  return (
    <div className="compare">
      <div className="compare-controls">
        <label>Compare with
          <select value={settings.passport} onChange={(e) => onChange({ ...settings, passport: e.target.value })}>
            <option value="">Choose a passport…</option>
            {sorted.map((p) => <option key={p} value={p}>{countryName(p)}</option>)}
          </select>
        </label>
        <fieldset>
          <legend className="sr-only">Mode</legend>
          <label className="check"><input type="radio" checked={settings.mode === 'instead'} onChange={() => onChange({ ...settings, mode: 'instead' })} /> Instead of my passports</label>
          <label className="check"><input type="radio" checked={settings.mode === 'add'} onChange={() => onChange({ ...settings, mode: 'add' })} /> In addition (dual nationality)</label>
        </fieldset>
        <label className="check">
          <input type="checkbox" checked={settings.keepDocs} onChange={(e) => onChange({ ...settings, keepDocs: e.target.checked })} />
          Keep my visas and permits
        </label>
      </div>
      {settings.mode === 'add' && settings.passport && (
        <p className="hint">Note: some countries (for example China) do not allow dual nationality.</p>
      )}

      {settings.passport && !ready && <p className="hint">Loading…</p>}
      {ready && (
        <>
          <table className="compare-table">
            <thead>
              <tr><th></th><th>You now</th><th>{otherTitle}</th><th>Difference</th></tr>
            </thead>
            <tbody>
              {GROUPS.map((g) => {
                const a = count(results, g.test), b = count(otherResults, g.test);
                return (
                  <tr key={g.label}>
                    <th scope="row">{g.label}</th>
                    <td>{a}</td><td>{b}</td>
                    <td className={b - a > 0 ? 'pos' : b - a < 0 ? 'neg' : ''}>{b - a > 0 ? `+${b - a}` : b - a}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="hint">“Easy access” counts countries where you need no visa before you go. Your own and residence countries are not counted.</p>

          <DiffList title={`Easier with ${otherTitle} (${better.length})`} rows={better} onSelect={onSelect} />
          <DiffList title={`Harder with ${otherTitle} (${worse.length})`} rows={worse} onSelect={onSelect} />
        </>
      )}
    </div>
  );
}

function DiffList({ title, rows, onSelect }: { title: string; rows: { d: string; a: Result; b: Result }[]; onSelect: (c: string) => void }) {
  if (!rows.length) return null;
  return (
    <section>
      <h3>{title}</h3>
      <ul className="diff-list">
        {rows.map(({ d, a, b }) => (
          <li key={d}>
            <button className="link" onClick={() => onSelect(d)}>{flag(d)} {countryName(d)}</button>{' '}
            <span className={`mini-badge fill-${categoryOf(a.best)}`}>{headline(a.best)}</span> → <span className={`mini-badge fill-${categoryOf(b.best)}`}>{headline(b.best)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
