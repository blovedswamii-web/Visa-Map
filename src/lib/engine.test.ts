import { describe, expect, it } from 'vitest';
import { evaluate, categoryOf, checkDoc, type RuleSet } from './engine';
import rulesJson from '../../data/permit-rules.json';
import overridesJson from '../../data/overrides.json';
import docsJson from '../../data/documents.json';
import regionsJson from '../../data/regions.json';
import type { Override, PermitRule, Profile, DocType } from './types';

const { $comment, ...regions } = regionsJson as Record<string, unknown>;
const rules: RuleSet = {
  rules: rulesJson.rules as PermitRule[],
  overrides: overridesJson.overrides as Override[],
  docTypes: docsJson.documents as DocType[],
  regions: regions as Record<string, string[]>,
};

// Small fake dataset so tests do not depend on the downloaded data.
const data = {
  CN: { NL: 'visa required', DE: 'visa required', MX: 'visa required', TR: 'e-visa', GE: '30', PE: 'visa required', TH: '60', US: 'visa required', CY: 'visa required', BR: 'visa required' },
  NL: { MX: '180', US: 'eta' },
};

const profile: Profile = {
  passports: ['CN'],
  docs: [
    { uid: '1', type: 'schengen-rp', issuer: 'NL', validUntil: '2028-08-31' },
    { uid: '2', type: 'us-visa', validUntil: '2034-05-01' },
  ],
};
const TODAY = '2026-12-04';
const ev = (d: string, p: Profile = profile, today = TODAY) => evaluate(d, p, data, rules, today);

describe('engine', () => {
  it('marks the residence country', () => {
    expect(ev('NL').best.status).toBe('residence');
  });

  it('gives Schengen access through a Schengen residence permit', () => {
    const r = ev('DE');
    expect(r.best.status).toBe('visa-free');
    expect(categoryOf(r.best)).toBe('permit');
    expect(r.best.days).toBe(90);
  });

  it('gives Mexico through the US visa', () => {
    const r = ev('MX');
    expect(categoryOf(r.best)).toBe('permit');
    expect(r.best.via.kind === 'permit' && r.best.via.doc.type).toBe('us-visa');
  });

  it('uses overrides over the dataset (Türkiye 2026)', () => {
    const r = ev('TR');
    expect(r.best.status).toBe('visa-free');
    expect(r.best.days).toBe(90);
    expect(r.best.via.kind === 'passport' && r.best.via.source).toBe('override');
  });

  it('prefers the longer stay from a permit rule (Georgia 90 > 30)', () => {
    expect(ev('GE').best.days).toBe(90);
  });

  it('keeps the dataset when no rule applies', () => {
    expect(ev('TH').best).toMatchObject({ status: 'visa-free', days: 60 });
    expect(ev('US').best.status).toBe('visa-required');
  });

  it('expires time-limited overrides (Brazil after 2026)', () => {
    expect(ev('BR').best.status).toBe('visa-free');
    expect(ev('BR', profile, '2027-01-05').best.status).toBe('visa-required');
  });

  it('checks minimum validity and reports a near miss', () => {
    const short: Profile = { passports: ['CN'], docs: [{ uid: '2', type: 'us-visa', validUntil: '2027-02-01' }] };
    const r = ev('PE', short);
    expect(r.best.status).toBe('visa-required');
    expect(r.nearMisses[0]?.reason).toMatch(/183/);
  });

  it('notes unverified conditions when no expiry date is given', () => {
    const noDate: Profile = { passports: ['CN'], docs: [{ uid: '2', type: 'us-visa' }] };
    const r = ev('PE', noDate);
    expect(categoryOf(r.best)).toBe('permit');
    expect(r.best.unverified.length).toBeGreaterThan(0);
  });

  it('does not count a temporary Schengen permit for Mexico without the US visa', () => {
    const onlyRp: Profile = { passports: ['CN'], docs: [profile.docs[0]] };
    expect(ev('MX', onlyRp).best.status).toBe('visa-required');
  });

  it('takes the best of two passports', () => {
    const dual: Profile = { passports: ['CN', 'NL'], docs: [] };
    expect(ev('MX', dual).best).toMatchObject({ status: 'visa-free', days: 180 });
    expect(ev('NL', dual).best.status).toBe('own');
  });

  it('rejects expired documents', () => {
    expect(checkDoc({ uid: 'x', type: 'us-visa', validUntil: '2026-01-01' }, {}, TODAY).ok).toBe(false);
  });
});
