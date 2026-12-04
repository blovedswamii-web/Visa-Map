#!/usr/bin/env node
// Checks the hand-made rules (data/permit-rules.json, data/overrides.json) and prints a
// Markdown report of what needs a human check. Prints nothing when all is fine.
//   --check-links   also test that every source URL still opens
import fs from 'node:fs';

const STALE_DAYS = 90;
const SOON_DAYS = 30;
const today = new Date().toISOString().slice(0, 10);
const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

const rules = JSON.parse(fs.readFileSync('data/permit-rules.json', 'utf8')).rules.map((r) => ({ ...r, file: 'permit-rules.json' }));
const overrides = JSON.parse(fs.readFileSync('data/overrides.json', 'utf8')).overrides.map((r) => ({ ...r, file: 'overrides.json' }));
const all = [...rules, ...overrides];

const sections = { expired: [], ending: [], review: [], stale: [], uncertain: [], links: [] };
for (const r of all) {
  const name = `\`${r.id}\` (${r.file})`;
  if (r.validUntil && r.validUntil < today) sections.expired.push(`${name}: ended ${r.validUntil}. Remove it, or update it if the measure was extended.`);
  else if (r.validUntil && days(today, r.validUntil) <= SOON_DAYS) sections.ending.push(`${name}: ends ${r.validUntil}. Check if it will be extended.`);
  if (r.reviewBy && r.reviewBy <= today) sections.review.push(`${name}: review date ${r.reviewBy} reached.`);
  if (days(r.lastChecked, today) > STALE_DAYS) sections.stale.push(`${name}: last checked ${r.lastChecked} (${days(r.lastChecked, today)} days ago).`);
  if (r.confidence === 'uncertain') sections.uncertain.push(`${name}: sources disagree. Look for an official confirmation.`);
}

if (process.argv.includes('--check-links')) {
  const urls = [...new Set(all.flatMap((r) => r.sources.map((s) => s.url)))];
  for (const url of urls) {
    try {
      const res = await fetch(url, { method: 'GET', redirect: 'follow', signal: AbortSignal.timeout(20000), headers: { 'User-Agent': 'visa-map-rule-review' } });
      // 401/403/429 usually mean the site blocks robots, not that the page is gone.
      if (res.status >= 400 && ![401, 403, 429].includes(res.status)) sections.links.push(`${url} → HTTP ${res.status}`);
    } catch (e) {
      sections.links.push(`${url} → ${e.name === 'TimeoutError' ? 'timeout' : e.message}`);
    }
  }
}

const titles = {
  expired: '⛔ Ended rules (the app already ignores them)',
  ending: '⏳ Ending in the next 30 days',
  review: '📅 Review date reached',
  stale: `🕰️ Not checked for more than ${STALE_DAYS} days`,
  uncertain: '❓ Uncertain rules',
  links: '🔗 Source links that do not open',
};
const needsAction = ['expired', 'ending', 'review', 'stale', 'links'].some((k) => sections[k].length);
if (!needsAction) process.exit(0);

let out = `Automatic rule review, ${today}.\n\nEdit the files in \`data/\`, update \`lastChecked\`, and close this issue when done.\n`;
for (const [k, items] of Object.entries(sections)) {
  if (items.length) out += `\n### ${titles[k]}\n\n${items.map((i) => `- ${i}`).join('\n')}\n`;
}
console.log(out);
