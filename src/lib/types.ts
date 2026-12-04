export type Status =
  | 'own'
  | 'residence'
  | 'visa-free'
  | 'voa'
  | 'eta'
  | 'e-visa'
  | 'visa-required'
  | 'no-admission'
  | 'unknown';

export type Confidence = 'official' | 'reported' | 'uncertain';

export interface Source { title: string; url: string }

export interface Requirement { status: Status; days?: number }

export interface Override {
  id: string;
  passport: string;
  destination: string;
  requirement: Requirement;
  conditions: string[];
  validFrom?: string;
  validUntil?: string;
  reviewBy?: string;
  confidence: Confidence;
  sources: Source[];
  lastChecked: string;
}

export interface DocRequirement { doc: string; minValidityDays?: number; mustBeUsed?: boolean }

export interface PermitRule {
  id: string;
  destinations: string[];
  passports: 'any' | string[];
  requiresAnyOf: DocRequirement[];
  grants: Requirement;
  label?: string;
  conditions: string[];
  validFrom?: string;
  validUntil?: string;
  reviewBy?: string;
  confidence: Confidence;
  sources: Source[];
  lastChecked: string;
}

export interface DocType {
  id: string;
  label: string;
  group: string;
  residenceIn?: string | string[];
  implies?: string[];
}

/** A document the user holds. Stored only in the browser. */
export interface HeldDoc {
  uid: string;
  type: string;
  /** Country that issued it (for residence permits: your country of residence). */
  issuer?: string;
  validUntil?: string;
  used?: boolean;
}

export interface Profile {
  passports: string[];
  docs: HeldDoc[];
  travelDate?: string;
}

export type PassportData = Record<string, string>; // destination -> raw requirement

export interface Option {
  status: Status;
  days?: number;
  via:
    | { kind: 'passport'; passport: string; source: 'dataset' | 'override'; override?: Override }
    | { kind: 'permit'; passport: string; rule: PermitRule; doc: HeldDoc }
    | { kind: 'own'; passport: string }
    | { kind: 'residence'; doc: HeldDoc };
  /** Conditions we could not check because the user left fields empty. */
  unverified: string[];
}

export interface NearMiss { rule: PermitRule; doc: HeldDoc; reason: string }

export interface Result {
  destination: string;
  best: Option;
  options: Option[];
  nearMisses: NearMiss[];
}
