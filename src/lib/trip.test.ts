import { describe, expect, it } from 'vitest';
import { checkTrip, daysInclusive } from './trip';
import { RULES } from './rules';
import type { Profile } from './types';

const data = { CN: { FR: 'visa required', DE: 'visa required', NL: 'visa required', MX: 'visa required', TH: '60', AU: 'e-visa', US: 'visa required' } };
const profile: Profile = {
  passports: ['CN'],
  docs: [
    { uid: '1', type: 'schengen-rp', issuer: 'NL', validUntil: '2027-03-01' },
    { uid: '2', type: 'us-visa', validUntil: '2034-05-01' },
  ],
};
const TODAY = '2026-12-04';
const stop = (country: string, from: string, to: string) => ({ uid: country + from, country, from, to });

describe('trip planner', () => {
  it('counts days inclusively', () => expect(daysInclusive('2027-01-01', '2027-01-10')).toBe(10));

  it('flags a stay longer than allowed', () => {
    const { checks } = checkTrip([stop('TH', '2027-01-01', '2027-03-15')], profile, data, RULES, TODAY);
    expect(checks[0].level).toBe('problem');
  });

  it('asks for an e-visa and flags a visa requirement', () => {
    const { checks } = checkTrip([stop('AU', '2027-01-01', '2027-01-10'), stop('US', '2027-02-01', '2027-02-05')], profile, data, RULES, TODAY);
    expect(checks[0].level).toBe('action');
    expect(checks[1].level).toBe('problem');
  });

  it('warns when the permit expires during the stay', () => {
    const { checks } = checkTrip([stop('FR', '2027-02-20', '2027-03-05')], profile, data, RULES, TODAY);
    expect(checks[0].notes.some((n) => /expires/.test(n.text))).toBe(true);
  });

  it('applies the Schengen 90/180 rule but ignores the residence country', () => {
    const ok = checkTrip([stop('NL', '2027-01-01', '2027-06-30'), stop('FR', '2027-01-10', '2027-02-10')], profile, data, RULES, TODAY);
    expect(ok.schengenNote?.level).toBe('ok');
    const tooLong = checkTrip([stop('FR', '2027-01-01', '2027-02-15'), stop('DE', '2027-02-16', '2027-04-10')], profile, data, RULES, TODAY);
    expect(tooLong.schengenNote?.level).toBe('problem');
  });
});
