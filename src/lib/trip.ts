import type { PassportData, Profile, Result } from './types';
import { evaluate, expandRegions, type RuleSet } from './engine';
import { countryName } from './countries';
import { docType } from './rules';

export interface Stop { uid: string; country: string; from: string; to: string }

export type Level = 'ok' | 'info' | 'action' | 'warning' | 'problem';
export interface Note { level: Level; text: string }
export interface StopCheck { stop: Stop; result?: Result; stayDays: number; notes: Note[]; level: Level }

const DAY = 86_400_000;
const t = (d: string) => Date.parse(d + 'T00:00:00Z');
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const daysInclusive = (from: string, to: string) => Math.round((t(to) - t(from)) / DAY) + 1;
const ORDER: Level[] = ['ok', 'info', 'action', 'warning', 'problem'];
const worst = (notes: Note[]): Level => notes.reduce<Level>((w, n) => (ORDER.indexOf(n.level) > ORDER.indexOf(w) ? n.level : w), 'ok');

export function checkTrip(
  stops: Stop[],
  profile: Profile,
  data: Record<string, PassportData>,
  rules: RuleSet,
  today: string,
): { checks: StopCheck[]; schengenNote?: Note } {
  const sorted = [...stops].sort((a, b) => (a.from || '9999').localeCompare(b.from || '9999'));
  const schengen = new Set(expandRegions(['SCHENGEN'], rules.regions));
  const checks: StopCheck[] = sorted.map((stop) => {
    const notes: Note[] = [];
    if (!stop.country || !stop.from || !stop.to) {
      return { stop, stayDays: 0, notes: [{ level: 'info', text: 'Choose a country and dates.' }], level: 'info' };
    }
    if (stop.to < stop.from) {
      return { stop, stayDays: 0, notes: [{ level: 'problem', text: 'The end date is before the start date.' }], level: 'problem' };
    }
    const stayDays = daysInclusive(stop.from, stop.to);
    const result = evaluate(stop.country, { ...profile, travelDate: stop.from }, data, rules, today);
    const best = result.best;
    if (stop.from < today) notes.push({ level: 'info', text: 'This stop starts in the past.' });

    switch (best.status) {
      case 'own':
      case 'residence':
        notes.push({ level: 'ok', text: best.status === 'own' ? 'Your passport country.' : 'You live here.' });
        break;
      case 'visa-free':
        notes.push({ level: 'ok', text: best.via.kind === 'permit' ? `Visa-free because of your ${docType(best.via.doc.type)?.label ?? 'document'}.` : 'Visa-free.' });
        break;
      case 'voa':
        notes.push({ level: 'info', text: 'Visa on arrival: bring the fee, a return ticket and proof of accommodation.' });
        break;
      case 'eta':
        notes.push({ level: 'action', text: 'Apply online for the electronic travel authorization (eTA) before you go.' });
        break;
      case 'e-visa':
        notes.push({ level: 'action', text: 'Apply for the e-visa online before you go. Allow time for processing.' });
        break;
      case 'visa-required':
        notes.push({ level: 'problem', text: 'You need a visa from an embassy or consulate before you go.' });
        break;
      case 'no-admission':
        notes.push({ level: 'problem', text: 'Entry is not allowed with your passport.' });
        break;
      default:
        notes.push({ level: 'warning', text: 'No data for this destination. Check the official source.' });
    }

    if (best.days && !['own', 'residence'].includes(best.status) && stayDays > best.days) {
      notes.push({ level: 'problem', text: `Your stay is ${stayDays} days, but the maximum is ${best.days} days.` });
    }

    const rule = best.via.kind === 'permit' ? best.via.rule : best.via.kind === 'passport' ? best.via.override : undefined;
    if (rule?.validUntil && rule.validUntil < stop.to) {
      notes.push({ level: 'warning', text: `The rule that lets you in ends on ${rule.validUntil}, during this stay.` });
    }
    if (rule?.confidence === 'uncertain') notes.push({ level: 'warning', text: 'Sources disagree about this rule. Confirm with the embassy before you book.' });
    if (best.via.kind === 'permit') {
      const doc = best.via.doc;
      if (doc.validUntil && doc.validUntil < stop.to) {
        notes.push({ level: 'warning', text: `Your ${docType(doc.type)?.label ?? 'document'} expires on ${doc.validUntil}, before you leave ${countryName(stop.country)}.` });
      }
      for (const u of best.unverified) notes.push({ level: 'warning', text: u });
    }
    for (const n of result.nearMisses) {
      notes.push({ level: 'info', text: `A visa/permit rule could help here, but ${n.reason}.` });
    }
    return { stop, result, stayDays, notes, level: worst(notes) };
  });

  // Schengen 90/180: count each day spent in the Schengen area (not your residence or own country).
  const days = new Set<string>();
  for (const c of checks) {
    if (!c.result || !schengen.has(c.stop.country) || ['own', 'residence'].includes(c.result.best.status)) continue;
    if (c.result.best.days === undefined) continue; // e.g. EU freedom of movement
    for (let d = t(c.stop.from); d <= t(c.stop.to); d += DAY) days.add(iso(d));
  }
  let schengenNote: Note | undefined;
  if (days.size) {
    const list = [...days].sort();
    let maxInWindow = 0, worstEnd = '';
    for (const end of list) {
      const start = iso(t(end) - 179 * DAY);
      const n = list.filter((d) => d >= start && d <= end).length;
      if (n > maxInWindow) { maxInWindow = n; worstEnd = end; }
    }
    schengenNote = maxInWindow > 90
      ? { level: 'problem', text: `Schengen 90/180 rule: this plan has ${maxInWindow} days in the Schengen area in the 180 days up to ${worstEnd}. The maximum is 90.` }
      : { level: 'ok', text: `Schengen 90/180 rule: at most ${maxInWindow} of 90 days used in any 180-day window (only stops in this plan are counted; your days in your residence country do not count).` };
  }
  return { checks, schengenNote };
}
