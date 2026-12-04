import countries from 'i18n-iso-countries';
import en from 'i18n-iso-countries/langs/en.json';

countries.registerLocale(en);

const SHORT: Record<string, string> = {
  CN: 'China', GB: 'United Kingdom', NL: 'Netherlands', HK: 'Hong Kong', MO: 'Macao',
  TW: 'Taiwan', US: 'United States', RU: 'Russia', IR: 'Iran', LA: 'Laos', SY: 'Syria',
  TZ: 'Tanzania', MD: 'Moldova', CZ: 'Czechia', MK: 'North Macedonia', PS: 'Palestine',
  VA: 'Vatican City', FM: 'Micronesia', BN: 'Brunei', CD: 'DR Congo', CG: 'Congo',
  XK: 'Kosovo', CI: "Côte d'Ivoire", BO: 'Bolivia', VE: 'Venezuela', KR: 'South Korea',
};

export function countryName(code: string): string {
  return SHORT[code] ?? countries.getName(code, 'en') ?? code;
}

/** Map feature (world-atlas) to ISO alpha-2. Some features have no numeric id. */
const BY_NAME: Record<string, string> = { Kosovo: 'XK', 'N. Cyprus': 'CY', Somaliland: 'SO' };
export function featureToAlpha2(id: string | number | undefined, name: string): string | undefined {
  if (id !== undefined && id !== null) {
    const a2 = countries.numericToAlpha2(String(id).padStart(3, '0'));
    if (a2) return a2;
  }
  return BY_NAME[name];
}

/** Flag emoji from ISO alpha-2. */
export function flag(code: string): string {
  if (!/^[A-Z]{2}$/.test(code) || code === 'XK') return code === 'XK' ? '🇽🇰' : '🏳️';
  return String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}
