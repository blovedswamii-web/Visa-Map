import type {
  DocType, HeldDoc, NearMiss, Option, Override, PassportData, PermitRule, Profile, Result, Status,
} from './types';
import { RANK, parseRequirement, type Category } from './status';

export interface RuleSet {
  overrides: Override[];
  rules: PermitRule[];
  docTypes: DocType[];
  regions: Record<string, string[]>;
}

const DAY = 86_400_000;
const toTime = (d: string) => Date.parse(d + 'T00:00:00Z');

export function isActive(item: { validFrom?: string; validUntil?: string }, date: string): boolean {
  if (item.validFrom && date < item.validFrom) return false;
  if (item.validUntil && date > item.validUntil) return false;
  return true;
}

export function expandRegions(codes: string[], regions: Record<string, string[]>): string[] {
  return codes.flatMap((c) => regions[c] ?? [c]);
}

/** All document types a held document counts as (itself + implied types). */
function docCountsAs(doc: HeldDoc, docTypes: DocType[]): string[] {
  const out = new Set<string>([doc.type]);
  const queue = [doc.type];
  while (queue.length) {
    const t = docTypes.find((d) => d.id === queue.pop());
    for (const imp of t?.implies ?? []) if (!out.has(imp)) { out.add(imp); queue.push(imp); }
  }
  return [...out];
}

export function better(a: Option, b: Option): Option {
  const ra = RANK[a.status], rb = RANK[b.status];
  if (ra !== rb) return ra > rb ? a : b;
  // Same status: prefer longer stay, then dataset/official over less certain sources.
  const da = a.days ?? 0, db = b.days ?? 0;
  if (da !== db) return da > db ? a : b;
  return a;
}

export function categoryOf(o: Option): Category {
  if (o.status === 'visa-free' && o.via.kind === 'permit') return 'permit';
  return o.status;
}

/** Residence countries of the user, from residence-type documents with an issuer. */
export function residenceCountries(profile: Profile, rules: RuleSet): Map<string, HeldDoc> {
  const map = new Map<string, HeldDoc>();
  for (const doc of profile.docs) {
    const t = rules.docTypes.find((d) => d.id === doc.type);
    if (!t?.residenceIn || !doc.issuer) continue;
    const allowed = typeof t.residenceIn === 'string' ? rules.regions[t.residenceIn] ?? [] : t.residenceIn;
    if (allowed.includes(doc.issuer)) map.set(doc.issuer, doc);
  }
  for (const doc of profile.docs) {
    const t = rules.docTypes.find((d) => d.id === doc.type);
    if (t && Array.isArray(t.residenceIn) && t.residenceIn.length === 1) map.set(t.residenceIn[0], doc);
  }
  return map;
}

export function evaluate(
  destination: string,
  profile: Profile,
  data: Record<string, PassportData>,
  rules: RuleSet,
  today: string,
): Result {
  const date = profile.travelDate || today;
  const options: Option[] = [];
  const nearMisses: NearMiss[] = [];

  for (const p of profile.passports) {
    if (p === destination) {
      options.push({ status: 'own', via: { kind: 'own', passport: p }, unverified: [] });
      continue;
    }
    const ov = rules.overrides.find((o) => o.passport === p && o.destination === destination && isActive(o, date));
    if (ov) {
      options.push({ ...ov.requirement, via: { kind: 'passport', passport: p, source: 'override', override: ov }, unverified: [] });
    } else {
      const req = parseRequirement(data[p]?.[destination]);
      options.push({ ...req, via: { kind: 'passport', passport: p, source: 'dataset' }, unverified: [] });
    }
  }

  const residence = residenceCountries(profile, rules).get(destination);
  if (residence && !isExpired(residence, date)) {
    options.push({ status: 'residence', via: { kind: 'residence', doc: residence }, unverified: [] });
  }

  for (const rule of rules.rules) {
    if (!isActive(rule, date)) continue;
    if (!expandRegions(rule.destinations, rules.regions).includes(destination)) continue;
    const passport = rule.passports === 'any'
      ? profile.passports[0]
      : profile.passports.find((p) => (rule.passports as string[]).includes(p));
    if (!passport) continue;
    for (const req of rule.requiresAnyOf) {
      for (const doc of profile.docs) {
        if (!docCountsAs(doc, rules.docTypes).includes(req.doc)) continue;
        const check = checkDoc(doc, req, date);
        if (check.ok) {
          options.push({ ...rule.grants, via: { kind: 'permit', passport, rule, doc }, unverified: check.unverified });
        } else {
          nearMisses.push({ rule, doc, reason: check.reason });
        }
      }
    }
  }

  if (options.length === 0) options.push({ status: 'unknown', via: { kind: 'passport', passport: '', source: 'dataset' }, unverified: [] });
  const best = options.reduce(better);
  // Only show near misses that would have improved the result.
  const useful = nearMisses.filter((n) => RANK[n.rule.grants.status] > RANK[best.status]);
  return { destination, best, options, nearMisses: useful };
}

function isExpired(doc: HeldDoc, date: string) {
  return !!doc.validUntil && doc.validUntil < date;
}

export function checkDoc(
  doc: HeldDoc,
  req: { minValidityDays?: number; mustBeUsed?: boolean },
  date: string,
): { ok: true; unverified: string[] } | { ok: false; reason: string } {
  const unverified: string[] = [];
  if (doc.validUntil) {
    const left = Math.round((toTime(doc.validUntil) - toTime(date)) / DAY);
    if (left < 0) return { ok: false, reason: `your document expires on ${doc.validUntil}, before the travel date` };
    if (req.minValidityDays && left < req.minValidityDays) {
      return { ok: false, reason: `needs at least ${req.minValidityDays} more days of validity on arrival; yours has ${left}` };
    }
  } else if (req.minValidityDays) {
    unverified.push(`Must be valid for at least ${req.minValidityDays} more days when you arrive (add the expiry date to check this).`);
  }
  if (req.mustBeUsed) {
    if (doc.used === false) return { ok: false, reason: 'the visa must have been used at least once' };
    if (doc.used === undefined) unverified.push('The visa must have been used at least once.');
  }
  return { ok: true, unverified };
}

export function evaluateAll(
  destinations: string[],
  profile: Profile,
  data: Record<string, PassportData>,
  rules: RuleSet,
  today: string,
): Map<string, Result> {
  const out = new Map<string, Result>();
  for (const d of destinations) out.set(d, evaluate(d, profile, data, rules, today));
  return out;
}

export function statusCounts(results: Iterable<Result>): Record<Category, number> {
  const counts = {} as Record<Category, number>;
  for (const r of results) {
    const c = categoryOf(r.best);
    counts[c] = (counts[c] ?? 0) + 1;
  }
  return counts;
}

export type { Status };
