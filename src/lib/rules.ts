import rulesJson from '../../data/permit-rules.json';
import overridesJson from '../../data/overrides.json';
import docsJson from '../../data/documents.json';
import regionsJson from '../../data/regions.json';
import type { DocType, Override, PermitRule } from './types';
import type { RuleSet } from './engine';

const { $comment: _c, ...regions } = regionsJson as Record<string, unknown>;

export const RULES: RuleSet = {
  rules: rulesJson.rules as PermitRule[],
  overrides: overridesJson.overrides as Override[],
  docTypes: docsJson.documents as DocType[],
  regions: regions as Record<string, string[]>,
};

export function docType(id: string): DocType | undefined {
  return RULES.docTypes.find((d) => d.id === id);
}

/** Countries that may issue this document (for the "issued by" picker), or undefined. */
export function issuerChoices(id: string): string[] | undefined {
  const t = docType(id);
  if (!t?.residenceIn) return undefined;
  if (typeof t.residenceIn === 'string') return RULES.regions[t.residenceIn];
  return t.residenceIn.length > 1 ? t.residenceIn : undefined;
}

export function isVisaDoc(id: string) {
  return id.includes('visa');
}
