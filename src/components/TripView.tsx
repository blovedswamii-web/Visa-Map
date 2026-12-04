import type { PassportData, Profile } from '../lib/types';
import { checkTrip, type Level, type Stop } from '../lib/trip';
import { RULES } from '../lib/rules';
import { countryName, flag } from '../lib/countries';
import { headline } from './explain';
import { categoryOf } from '../lib/engine';

interface Props {
  stops: Stop[];
  onChange: (s: Stop[]) => void;
  profile: Profile;
  data: Record<string, PassportData>;
  countries: string[];
  today: string;
  onSelect: (c: string) => void;
  enabled: boolean;
}

const ICON: Record<Level, string> = { ok: '✅', info: 'ℹ️', action: '📝', warning: '⚠️', problem: '⛔' };
const LEVEL_TEXT: Record<Level, string> = { ok: 'OK', info: 'OK', action: 'Action needed', warning: 'Check', problem: 'Problem' };

export function TripView({ stops, onChange, profile, data, countries, today, onSelect, enabled }: Props) {
  if (!enabled) return <p className="hint">Add a passport first. Then plan your trip here.</p>;
  const sortedCountries = [...countries].sort((a, b) => countryName(a).localeCompare(countryName(b)));
  const { checks, schengenNote } = checkTrip(stops, profile, data, RULES, today);
  const update = (uid: string, patch: Partial<Stop>) => onChange(stops.map((s) => (s.uid === uid ? { ...s, ...patch } : s)));
  const addStop = () => {
    const last = [...stops].sort((a, b) => (a.to || '').localeCompare(b.to || '')).pop();
    const from = last?.to || today;
    onChange([...stops, { uid: crypto.randomUUID?.() ?? String(Date.now()), country: '', from, to: from }]);
  };
  const todo = checks.flatMap((c) => c.notes.filter((n) => n.level === 'action' || n.level === 'problem').map((n) => ({ c, n })));

  return (
    <div className="trip">
      <p className="hint">Add the countries you plan to visit, in any order. Each stop is checked on its own dates, with your passports, visas and permits.</p>

      <ol className="stops">
        {checks.map(({ stop, result, stayDays, notes, level }) => (
          <li key={stop.uid} className={`stop level-${level}`}>
            <div className="stop-fields">
              <select aria-label="Country" value={stop.country} onChange={(e) => update(stop.uid, { country: e.target.value })}>
                <option value="">Choose country…</option>
                {sortedCountries.map((c) => <option key={c} value={c}>{countryName(c)}</option>)}
              </select>
              <label>From <input type="date" value={stop.from} onChange={(e) => update(stop.uid, { from: e.target.value })} /></label>
              <label>To <input type="date" value={stop.to} min={stop.from} onChange={(e) => update(stop.uid, { to: e.target.value })} /></label>
              <button className="link" onClick={() => onChange(stops.filter((s) => s.uid !== stop.uid))}>Remove</button>
            </div>
            {result && (
              <div className="stop-result">
                <button className="link" onClick={() => onSelect(stop.country)}>
                  {flag(stop.country)} {countryName(stop.country)}
                </button>
                <span className={`mini-badge fill-${categoryOf(result.best)}`}>{headline(result.best)}</span>
                <span className="hint">{stayDays} day{stayDays === 1 ? '' : 's'} · {ICON[level]} {LEVEL_TEXT[level]}</span>
              </div>
            )}
            <ul className="notes">
              {notes.map((n, i) => <li key={i}><span aria-hidden="true">{ICON[n.level]}</span> {n.text}</li>)}
            </ul>
          </li>
        ))}
      </ol>
      <button className="primary" onClick={addStop}>+ Add stop</button>

      {schengenNote && <div className={`banner ${schengenNote.level === 'problem' ? 'error' : ''}`}>{ICON[schengenNote.level]} {schengenNote.text}</div>}

      {todo.length > 0 && (
        <section>
          <h3>To do before you go</h3>
          <ul>
            {todo.map(({ c, n }, i) => <li key={i}><strong>{countryName(c.stop.country)}</strong>: {n.text}</li>)}
          </ul>
        </section>
      )}
    </div>
  );
}
