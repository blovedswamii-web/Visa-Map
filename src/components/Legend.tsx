import { CATEGORIES, CATEGORY_LABEL, type Category } from '../lib/status';

interface Props {
  counts: Record<Category, number>; focus: Category | null; onFocus: (c: Category | null) => void; enabled: boolean;
  minDays: number; onMinDays: (n: number) => void;
}

export function Legend({ counts, focus, onFocus, enabled, minDays, onMinDays }: Props) {
  const shown = CATEGORIES.filter((c) => c !== 'residence');
  return (
    <div className="legend" role="group" aria-label="Legend. Select a category to highlight it on the map.">
      {shown.map((c) => (
        <button
          key={c}
          className={`legend-item ${focus === c ? 'on' : ''}`}
          aria-pressed={focus === c}
          disabled={!enabled}
          onClick={() => onFocus(focus === c ? null : c)}
        >
          <svg width="16" height="16" aria-hidden="true"><rect width="16" height="16" rx="4" className={`fill-${c}`} /></svg>
          <span>{CATEGORY_LABEL[c]}</span>
          {enabled && c !== 'own' && <span className="count">{counts[c] ?? 0}</span>}
        </button>
      ))}
      <label className="min-days">
        Stay at least
        <select value={minDays} disabled={!enabled} onChange={(e) => onMinDays(Number(e.target.value))}>
          {[0, 7, 14, 30, 60, 90, 180].map((n) => <option key={n} value={n}>{n === 0 ? 'any length' : `${n} days`}</option>)}
        </select>
      </label>
    </div>
  );
}
