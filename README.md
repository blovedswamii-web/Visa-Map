# Visa Map

A web app (installable as a PWA) that shows where you can travel. You enter your
**passports**, **visas** and **residence permits**, and the world map shows which countries
are visa-free, visa on arrival, eTA, e-visa or visa required. A special category shows the
countries that are visa-free **because of a visa or permit you hold** (for example, Mexico with a
valid US visa).

Tabs:
- **Map**: coloured world map. Filter by category or by minimum stay length (for example "at least 30 days").
- **List**: the same result as a searchable list.
- **Trip**: plan stops with dates. Each stop is checked on its own dates: entry rule, maximum stay,
  documents that expire during the stay, rules that end, and the Schengen 90/180-day rule.
  Shows a "to do before you go" list (e-visas, eTAs, visas).
- **Compare**: compare your situation with another passport, instead of yours or in addition
  (dual nationality), with or without your visas and permits.
- **Updates**: rules that end soon, manual corrections, and changes found by the daily data check.

Your data stays in your browser (`localStorage`). Nothing is uploaded.

> ⚠️ Visa rules change often. This app is a planning tool. Always check the official
> government or embassy source before you travel.

## How the data works

| Layer | File | Updated by |
|---|---|---|
| Passport → destination rules (199 passports) | `public/data/passports/*.json` | Daily GitHub Action (`update-data.yml`) from the open [Passport Index Data](https://github.com/imorte/passport-index-data) (MIT) |
| Corrections when the dataset is behind | `data/overrides.json` | By hand, with sources |
| Visa / residence-permit rules | `data/permit-rules.json` | By hand, with sources |
| Document types you can add | `data/documents.json` | By hand |
| Country groups (e.g. Schengen) | `data/regions.json` | By hand |

For each country the app takes the **best** result from:
1. each of your passports (an active override wins over the dataset),
2. your country of residence,
3. every permit rule that matches your documents (expiry dates and minimum validity are checked
   on your travel date).

Each hand-made rule has a `confidence` (`official`, `reported`, `uncertain`), sources and a
`lastChecked` date, which the app shows.

### Automation

- **`update-data.yml`** (daily): downloads the dataset. If something changed, it commits the
  new data, adds the differences to `public/data/changelog.json` (shown in the *Updates* tab)
  and redeploys.
- **`review-rules.yml`** (weekly): opens or updates a GitHub issue labelled `rule-review`
  when a rule ended, ends within 30 days, reached its `reviewBy` date, was not checked for
  90 days, or has a broken source link.
- **`deploy.yml`**: tests, builds and deploys to GitHub Pages on every push to `main`.

Note: GitHub turns off scheduled workflows in a public repository after 60 days without
activity. If that happens, open the *Actions* tab and enable them again.

## Add or change a rule

Add an object to `data/permit-rules.json`:

```jsonc
{
  "id": "example-country-us-visa",
  "destinations": ["XX"],                 // ISO codes or a group from regions.json
  "passports": "any",                     // or ["CN", "IN"]
  "requiresAnyOf": [{ "doc": "us-visa", "minValidityDays": 180, "mustBeUsed": true }],
  "grants": { "status": "visa-free", "days": 30 },
  "conditions": ["Text shown to the user."],
  "validFrom": "2026-01-01",              // optional
  "validUntil": "2026-12-31",            // optional
  "confidence": "official",
  "sources": [{ "title": "Ministry of Foreign Affairs", "url": "https://…" }],
  "lastChecked": "2026-12-04"
}
```

Statuses: `visa-free`, `voa`, `eta`, `e-visa`, `visa-required`, `no-admission`.
Then run `npm test`.

## Develop

```bash
npm install
npm run dev        # local server
npm test           # rule engine tests
npm run sync-data  # download the newest dataset
npm run review-rules
```

Stack: React, Vite, TypeScript, d3-geo + world-atlas (Natural Earth) for the map, vite-plugin-pwa.
