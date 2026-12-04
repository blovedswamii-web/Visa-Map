import type { Option } from '../lib/types';
import { countryName } from '../lib/countries';
import { docType } from '../lib/rules';
import { CATEGORY_LABEL } from '../lib/status';
import { categoryOf } from '../lib/engine';

export function headline(o: Option): string {
  const base = CATEGORY_LABEL[categoryOf(o)];
  return o.days ? `${base} · up to ${o.days} days` : base;
}

export function why(o: Option): string {
  switch (o.via.kind) {
    case 'own':
      return `You hold a ${countryName(o.via.passport)} passport.`;
    case 'residence':
      return `You live here (${docType(o.via.doc.type)?.label ?? 'residence permit'}).`;
    case 'permit': {
      const doc = docType(o.via.doc.type)?.label ?? o.via.doc.type;
      return o.via.rule.label ? `${o.via.rule.label}.` : `Because you hold: ${doc}.`;
    }
    case 'passport':
      return o.via.source === 'override'
        ? `With your ${countryName(o.via.passport)} passport. This is a recent rule change that we added manually.`
        : `With your ${countryName(o.via.passport)} passport.`;
  }
}
