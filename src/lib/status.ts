import type { Status } from './types';

/** Higher = easier to enter. */
export const RANK: Record<Status, number> = {
  own: 8,
  residence: 7,
  'visa-free': 6,
  voa: 5,
  eta: 4,
  'e-visa': 3,
  'visa-required': 2,
  'no-admission': 1,
  unknown: 0,
};

export const STATUS_LABEL: Record<Status, string> = {
  own: 'Your passport country',
  residence: 'Your country of residence',
  'visa-free': 'Visa-free',
  voa: 'Visa on arrival',
  eta: 'Electronic travel authorization (eTA)',
  'e-visa': 'e-Visa (apply online)',
  'visa-required': 'Visa required',
  'no-admission': 'Entry not allowed',
  unknown: 'No data',
};

/** Legend order, easiest first. 'permit' is visa-free thanks to a visa or permit you hold. */
export type Category = Status | 'permit';
export const CATEGORIES: Category[] = [
  'own', 'residence', 'visa-free', 'permit', 'voa', 'eta', 'e-visa', 'visa-required', 'no-admission', 'unknown',
];
export const CATEGORY_LABEL: Record<Category, string> = {
  ...STATUS_LABEL,
  own: 'Your passport / residence',
  residence: 'Your country of residence',
  permit: 'Visa-free thanks to your visa or permit',
};

export function parseRequirement(raw: string | undefined): { status: Status; days?: number } {
  if (raw === undefined) return { status: 'unknown' };
  if (raw === '-1') return { status: 'own' };
  if (/^\d+$/.test(raw)) return { status: 'visa-free', days: Number(raw) };
  switch (raw) {
    case 'visa free': return { status: 'visa-free' };
    case 'visa on arrival': return { status: 'voa' };
    case 'eta': return { status: 'eta' };
    case 'e-visa': return { status: 'e-visa' };
    case 'visa required': return { status: 'visa-required' };
    case 'no admission': return { status: 'no-admission' };
    default: return { status: 'unknown' };
  }
}
