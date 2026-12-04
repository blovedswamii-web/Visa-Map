import type { Profile, Result, Source } from '../lib/types';
import { countryName, flag } from '../lib/countries';
import { categoryOf } from '../lib/engine';
import { headline, why } from './explain';

interface Props { code: string; result?: Result; profile: Profile; onClose: () => void; sourceUpdated: string | null }

const CONF_TEXT = {
  official: 'Official source',
  reported: 'Reported by reliable sources — not confirmed on an official page',
  uncertain: 'Sources disagree — check before you travel',
} as const;

function Sources({ list }: { list: Source[] }) {
  return (
    <ul className="sources">
      {list.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{s.title}</a></li>)}
    </ul>
  );
}

export function CountryDetails({ code, result, profile, onClose, sourceUpdated }: Props) {
  const best = result?.best;
  const others = result?.options.filter((o) => o !== best && o.status !== 'unknown') ?? [];
  const rule = best?.via.kind === 'permit' ? best.via.rule : best?.via.kind === 'passport' ? best.via.override : undefined;

  return (
    <aside className="details" aria-label={`Details for ${countryName(code)}`}>
      <div className="details-head">
        <h2><span aria-hidden="true">{flag(code)}</span> {countryName(code)}</h2>
        <button className="close" aria-label="Close details" onClick={onClose}>×</button>
      </div>

      {!profile.passports.length && <p>Add a passport to see the entry rules.</p>}

      {best && (
        <>
          <div className={`status-badge fill-${categoryOf(best)}`}>{headline(best)}</div>
          <p>{why(best)}</p>

          {rule && (
            <>
              {rule.conditions.length > 0 && (
                <>
                  <h3>Conditions</h3>
                  <ul>{rule.conditions.map((c) => <li key={c}>{c}</li>)}</ul>
                </>
              )}
              {best.unverified.length > 0 && (
                <div className="banner warn-banner">
                  <strong>Please check:</strong>
                  <ul>{best.unverified.map((u) => <li key={u}>{u}</li>)}</ul>
                </div>
              )}
              <p className={`confidence conf-${rule.confidence}`}>● {CONF_TEXT[rule.confidence]}</p>
              {rule.validUntil && <p className="hint">This rule is valid until {rule.validUntil}.</p>}
              <h3>Sources</h3>
              <Sources list={rule.sources} />
              <p className="hint">Last checked: {rule.lastChecked}</p>
            </>
          )}

          {best.via.kind === 'passport' && best.via.source === 'dataset' && (
            <p className="hint">
              From the Passport Index dataset{sourceUpdated ? ` (updated ${sourceUpdated})` : ''}. Check the destination's
              official government or embassy website before you travel.
            </p>
          )}

          {others.length > 0 && (
            <>
              <h3>Also checked</h3>
              <ul className="others">
                {others.map((o, i) => <li key={i}><strong>{headline(o)}</strong> — {why(o)}</li>)}
              </ul>
            </>
          )}

          {result!.nearMisses.length > 0 && (
            <>
              <h3>Almost</h3>
              <ul className="others">
                {result!.nearMisses.map((n, i) => (
                  <li key={i}>A rule gives {n.rule.grants.status.replace('-', ' ')} entry here, but {n.reason}.</li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </aside>
  );
}
