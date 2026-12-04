import { useEffect, useMemo, useState } from 'react';
import type { PassportData, Result } from './lib/types';
import { evaluateAll, statusCounts, categoryOf } from './lib/engine';
import { RULES } from './lib/rules';
import { useProfile, useLocalState, todayIso } from './lib/storage';
import { expandRegions } from './lib/engine';
import { ProfilePanel } from './components/ProfilePanel';
import { WorldMap } from './components/WorldMap';
import { Legend } from './components/Legend';
import { CountryDetails } from './components/CountryDetails';
import { ListView } from './components/ListView';
import { ChangesView } from './components/ChangesView';
import { TripView } from './components/TripView';
import { CompareView, type CompareSettings } from './components/CompareView';
import type { Stop } from './lib/trip';
import type { Category } from './lib/status';

export interface Meta {
  source: { name: string; url: string; license: string; updated: string | null };
  syncedAt: string;
  passports: string[];
}

type Tab = 'map' | 'list' | 'trip' | 'compare' | 'changes';
const TAB_LABEL: Record<Tab, string> = { map: 'Map', list: 'List', trip: 'Trip', compare: 'Compare', changes: 'Updates' };

export default function App() {
  const [profile, setProfile] = useProfile();
  const [meta, setMeta] = useState<Meta | null>(null);
  const [data, setData] = useState<Record<string, PassportData>>({});
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [focus, setFocus] = useState<Category | null>(null);
  const [tab, setTab] = useState<Tab>('map');
  const [mapCountries, setMapCountries] = useState<string[]>([]);
  const [minDays, setMinDays] = useState(0);
  const [stops, setStops] = useLocalState<Stop[]>('visa-map-trip-v1', []);
  const [compare, setCompare] = useLocalState<CompareSettings>('visa-map-compare-v1', { passport: '', mode: 'instead', keepDocs: true });
  const today = todayIso();

  useEffect(() => {
    fetch('./data/meta.json').then((r) => r.json()).then(setMeta).catch(() => setError('Could not load the visa data. Check your connection.'));
  }, []);

  useEffect(() => {
    const needed = [...profile.passports, ...(compare.passport ? [compare.passport] : [])];
    const missing = needed.filter((p) => !data[p]);
    if (!missing.length) return;
    Promise.all(missing.map((p) => fetch(`./data/passports/${p}.json`).then((r) => r.json())))
      .then((files) => setData((old) => ({ ...old, ...Object.fromEntries(files.map((f) => [f.passport, f.d])) })))
      .catch(() => setError('Could not load data for one of your passports.'));
  }, [profile.passports, compare.passport, data]);

  const destinations = useMemo(() => {
    const set = new Set<string>(mapCountries);
    for (const p of profile.passports) for (const d of Object.keys(data[p] ?? {})) set.add(d);
    for (const r of RULES.rules) for (const d of expandRegions(r.destinations, RULES.regions)) set.add(d);
    return [...set];
  }, [mapCountries, data, profile.passports]);

  const ready = profile.passports.length > 0 && profile.passports.every((p) => data[p]);
  const results: Map<string, Result> = useMemo(
    () => (ready ? evaluateAll(destinations, profile, data, RULES, today) : new Map()),
    [ready, destinations, profile, data, today],
  );
  const counts = useMemo(() => statusCounts([...results.values()].filter((r) => !['own', 'residence'].includes(categoryOf(r.best)))), [results]);
  const selectedResult = selected ? results.get(selected) : undefined;

  return (
    <div className="app">
      {/* Shared SVG pattern: stripes mark "visa-free thanks to your visa or permit". */}
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <defs>
          <pattern id="permit-stripes" patternUnits="userSpaceOnUse" width="5" height="5" patternTransform="rotate(45)">
            <rect width="5" height="5" className="stripe-bg" />
            <line x1="1" y1="0" x2="1" y2="5" className="stripe-line" strokeWidth="2" />
          </pattern>
        </defs>
      </svg>
      <header className="topbar">
        <div className="brand">
          <img src="./icons/icon.svg" alt="" width={28} height={28} />
          <h1>Visa Map</h1>
        </div>
        <nav className="tabs" role="tablist">
          {(Object.keys(TAB_LABEL) as Tab[]).map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>
              {TAB_LABEL[t]}
            </button>
          ))}
        </nav>
      </header>

      <main className={`layout ${profile.passports.length ? '' : 'onboarding'}`}>
        <ProfilePanel profile={profile} onChange={setProfile} passports={meta?.passports ?? []} today={today} />

        <section className="content">
          {error && <div className="banner error">{error}</div>}
          {!profile.passports.length && (
            <div className="banner">Add your passport under “Your passports” to colour the map. Your data stays in this browser.</div>
          )}

          {tab === 'map' && (
            <>
              <Legend counts={counts} focus={focus} onFocus={setFocus} enabled={ready} minDays={minDays} onMinDays={setMinDays} />
              <WorldMap results={results} focus={focus} minDays={minDays} selected={selected} onSelect={setSelected} onCountries={setMapCountries} />
            </>
          )}
          {tab === 'list' && <ListView results={results} onSelect={setSelected} enabled={ready} />}
          {tab === 'trip' && (
            <TripView stops={stops} onChange={setStops} profile={profile} data={data} countries={destinations} today={today} onSelect={setSelected} enabled={ready} />
          )}
          {tab === 'compare' && (
            <CompareView settings={compare} onChange={setCompare} profile={profile} results={results} data={data} destinations={destinations}
              passports={meta?.passports ?? []} today={today} onSelect={setSelected} enabled={ready} />
          )}
          {tab === 'changes' && <ChangesView profile={profile} today={today} onSelect={setSelected} />}

          <footer className="footnote">
            Passport data: <a href={meta?.source.url} target="_blank" rel="noreferrer">{meta?.source.name ?? '…'}</a>
            {meta?.source.updated && <> (source updated {meta.source.updated})</>}, plus {RULES.overrides.length} manual corrections and {RULES.rules.length} visa/permit rules.
            <strong> Rules change often. Always check the official source before you travel.</strong>
          </footer>
        </section>

        {selected && (
          <CountryDetails code={selected} result={selectedResult} profile={profile} onClose={() => setSelected(null)} sourceUpdated={meta?.source.updated ?? null} />
        )}
      </main>
    </div>
  );
}
