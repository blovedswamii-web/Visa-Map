import { useState } from 'react';
import type { HeldDoc, Profile } from '../lib/types';
import { countryName, flag } from '../lib/countries';
import { RULES, docType, issuerChoices, isVisaDoc } from '../lib/rules';

interface Props { profile: Profile; onChange: (p: Profile) => void; passports: string[]; today: string }

export function ProfilePanel({ profile, onChange, passports, today }: Props) {
  const [newDoc, setNewDoc] = useState('');
  const sorted = [...passports].sort((a, b) => countryName(a).localeCompare(countryName(b)));
  const groups = [...new Set(RULES.docTypes.map((d) => d.group))];

  const update = (p: Partial<Profile>) => onChange({ ...profile, ...p });
  const updateDoc = (uid: string, patch: Partial<HeldDoc>) =>
    update({ docs: profile.docs.map((d) => (d.uid === uid ? { ...d, ...patch } : d)) });

  return (
    <aside className="panel" aria-label="Your documents">
      <h2>Your passports</h2>
      <div className="chips">
        {profile.passports.map((p) => (
          <span key={p} className="chip">
            {flag(p)} {countryName(p)}
            <button aria-label={`Remove ${countryName(p)}`} onClick={() => update({ passports: profile.passports.filter((x) => x !== p) })}>×</button>
          </span>
        ))}
      </div>
      <select
        aria-label="Add a passport"
        value=""
        onChange={(e) => e.target.value && update({ passports: [...profile.passports, e.target.value] })}
      >
        <option value="">+ Add passport…</option>
        {sorted.filter((p) => !profile.passports.includes(p)).map((p) => (
          <option key={p} value={p}>{countryName(p)}</option>
        ))}
      </select>
      {profile.passports.length > 1 && <p className="hint">With more than one passport, the map shows the best result for each country.</p>}

      <h2>Your visas &amp; residence permits</h2>
      {profile.docs.length === 0 && <p className="hint">Add visas or permits you hold. Some countries let you in without a visa if you have them.</p>}
      <ul className="docs">
        {profile.docs.map((d) => {
          const t = docType(d.type);
          const issuers = issuerChoices(d.type);
          const expired = d.validUntil && d.validUntil < (profile.travelDate || today);
          return (
            <li key={d.uid} className="doc">
              <div className="doc-head">
                <strong>{t?.label ?? d.type}</strong>
                <button className="link" aria-label="Remove document" onClick={() => update({ docs: profile.docs.filter((x) => x.uid !== d.uid) })}>Remove</button>
              </div>
              {issuers && (
                <label>Issued by
                  <select value={d.issuer ?? ''} onChange={(e) => updateDoc(d.uid, { issuer: e.target.value || undefined })}>
                    <option value="">Choose country…</option>
                    {[...issuers].sort((a, b) => countryName(a).localeCompare(countryName(b))).map((c) => <option key={c} value={c}>{countryName(c)}</option>)}
                  </select>
                </label>
              )}
              <label>Valid until
                <input type="date" value={d.validUntil ?? ''} onChange={(e) => updateDoc(d.uid, { validUntil: e.target.value || undefined })} />
              </label>
              {expired && <p className="warn">This document has expired by the travel date.</p>}
              {isVisaDoc(d.type) && (
                <label className="check">
                  <input type="checkbox" checked={!!d.used} onChange={(e) => updateDoc(d.uid, { used: e.target.checked })} />
                  Used at least once
                </label>
              )}
            </li>
          );
        })}
      </ul>
      <select
        aria-label="Add a visa or permit"
        value={newDoc}
        onChange={(e) => {
          const type = e.target.value;
          setNewDoc('');
          if (type) update({ docs: [...profile.docs, { uid: crypto.randomUUID?.() ?? String(Date.now()), type }] });
        }}
      >
        <option value="">+ Add visa or permit…</option>
        {groups.map((g) => (
          <optgroup key={g} label={g}>
            {RULES.docTypes.filter((d) => d.group === g).map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
          </optgroup>
        ))}
      </select>

      <h2>Travel date</h2>
      <input
        type="date"
        aria-label="Travel date"
        value={profile.travelDate ?? ''}
        min={today}
        onChange={(e) => update({ travelDate: e.target.value || undefined })}
      />
      <p className="hint">Leave empty for today. Used to check expiry dates and time-limited rules.</p>

      <p className="privacy">🔒 Saved only in this browser. Nothing is uploaded.</p>
    </aside>
  );
}
