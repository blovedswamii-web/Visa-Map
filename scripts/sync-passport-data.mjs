#!/usr/bin/env node
// Downloads the open Passport Index dataset and writes one small JSON file per passport
// into public/data/passports/. Records every change in public/data/changelog.json.
// Run: node scripts/sync-passport-data.mjs   (writes nothing if the data did not change)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const SOURCE = {
  name: 'Passport Index Data (imorte/passport-index-data)',
  repo: 'https://github.com/imorte/passport-index-data',
  csv: 'https://raw.githubusercontent.com/imorte/passport-index-data/main/passport-index-tidy-iso2.csv',
  readme: 'https://raw.githubusercontent.com/imorte/passport-index-data/main/README.md',
  license: 'MIT',
};
const OUT = path.resolve('public/data');
const PASSPORT_DIR = path.join(OUT, 'passports');
const MAX_CHANGELOG = 3000;
const ALLOWED = /^(-1|\d{1,3}|visa free|visa on arrival|eta|e-visa|visa required|no admission)$/;

async function get(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'visa-map-data-sync' } });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return res.text();
}

function parseCsv(text) {
  const data = {};
  const lines = text.trim().split(/\r?\n/);
  if (!/^Passport,Destination,Requirement$/i.test(lines[0])) throw new Error('Unexpected CSV header: ' + lines[0]);
  let unknown = new Set();
  for (const line of lines.slice(1)) {
    const [p, d, ...rest] = line.split(',');
    const req = rest.join(',').trim().toLowerCase();
    if (!/^[A-Z]{2}$/.test(p) || !/^[A-Z]{2}$/.test(d)) continue;
    if (!ALLOWED.test(req)) unknown.add(req);
    (data[p] ??= {})[d] = req;
  }
  if (unknown.size) console.warn('Unknown requirement values (kept as-is):', [...unknown].join(' | '));
  return data;
}

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}

const csv = await get(SOURCE.csv);
let sourceUpdated = null;
try {
  const readme = await get(SOURCE.readme);
  sourceUpdated = readme.match(/Last updated:\s*\**([^*\n]+)\**/i)?.[1]?.trim() ?? null;
} catch (e) { console.warn('Could not read source README:', e.message); }

const data = parseCsv(csv);
const passports = Object.keys(data).sort();
if (passports.length < 150) throw new Error(`Only ${passports.length} passports parsed; refusing to overwrite data.`);

const hash = crypto.createHash('sha256').update(JSON.stringify(data, Object.keys(data).sort())).digest('hex').slice(0, 16);
const meta = readJson(path.join(OUT, 'meta.json'), {});
if (meta.dataHash === hash) {
  console.log(`No change (hash ${hash}, source updated ${sourceUpdated}).`);
  process.exit(0);
}

fs.mkdirSync(PASSPORT_DIR, { recursive: true });
const today = new Date().toISOString().slice(0, 10);
const changes = [];
for (const p of passports) {
  const file = path.join(PASSPORT_DIR, `${p}.json`);
  const old = readJson(file, null);
  const next = Object.fromEntries(Object.entries(data[p]).sort(([a], [b]) => a.localeCompare(b)));
  if (old) {
    for (const d of new Set([...Object.keys(old.d), ...Object.keys(next)])) {
      if (old.d[d] !== next[d]) changes.push({ date: today, passport: p, destination: d, from: old.d[d] ?? null, to: next[d] ?? null });
    }
  }
  fs.writeFileSync(file, JSON.stringify({ passport: p, d: next }) + '\n');
}

const changelogFile = path.join(OUT, 'changelog.json');
const changelog = readJson(changelogFile, { changes: [] });
changelog.changes = [...changes, ...changelog.changes].slice(0, MAX_CHANGELOG);
fs.writeFileSync(changelogFile, JSON.stringify(changelog, null, 0) + '\n');

fs.writeFileSync(path.join(OUT, 'meta.json'), JSON.stringify({
  source: { name: SOURCE.name, url: SOURCE.repo, license: SOURCE.license, updated: sourceUpdated },
  dataHash: hash,
  syncedAt: today,
  passports,
}, null, 2) + '\n');

console.log(`Updated data: ${passports.length} passports, ${changes.length} changes (hash ${hash}).`);
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `changes=${changes.length}\nchanged=true\n`);
