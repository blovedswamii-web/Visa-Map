import { CATEGORIES, CATEGORY_LABEL, type Category } from '../lib/status';

interface Props { counts: Record<Category, number>; focus: Category | null; onFocus: (c: Category | null) => void; enabled: boolean }

export function Legend({ counts, focus, onFocus, enabled }: Props) {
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
    </div>
  );
}
