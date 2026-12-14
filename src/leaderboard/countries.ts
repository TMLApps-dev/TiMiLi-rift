import type { Language } from '../localization/i18n';

export interface CountryOption {
  code: string;
  name: string;
  flag: string;
}

// Standard ISO 3166-1 alpha-2 country codes (sorted alphabetically by code)
export const ISO_COUNTRY_CODES: readonly string[] = [
  'AD', 'AE', 'AF', 'AG', 'AL', 'AM', 'AO', 'AR', 'AT', 'AU', 'AZ',
  'BA', 'BB', 'BD', 'BE', 'BF', 'BG', 'BH', 'BI', 'BJ', 'BN', 'BO', 'BR', 'BS', 'BT', 'BW', 'BY', 'BZ',
  'CA', 'CD', 'CF', 'CG', 'CH', 'CI', 'CL', 'CM', 'CN', 'CO', 'CR', 'CU', 'CV', 'CY', 'CZ',
  'DE', 'DJ', 'DK', 'DM', 'DO', 'DZ',
  'EC', 'EE', 'EG', 'ER', 'ES', 'ET',
  'FI', 'FJ', 'FR',
  'GA', 'GB', 'GD', 'GE', 'GH', 'GM', 'GN', 'GQ', 'GR', 'GT', 'GW', 'GY',
  'HK', 'HN', 'HR', 'HT', 'HU',
  'ID', 'IE', 'IL', 'IN', 'IQ', 'IR', 'IS', 'IT',
  'JM', 'JO', 'JP',
  'KE', 'KG', 'KH', 'KI', 'KM', 'KN', 'KP', 'KR', 'KW', 'KZ',
  'LA', 'LB', 'LC', 'LI', 'LK', 'LR', 'LS', 'LT', 'LU', 'LV', 'LY',
  'MA', 'MC', 'MD', 'ME', 'MG', 'MH', 'MK', 'ML', 'MM', 'MN', 'MR', 'MT', 'MU', 'MV', 'MW', 'MX', 'MY', 'MZ',
  'NA', 'NE', 'NG', 'NI', 'NL', 'NO', 'NP', 'NR', 'NZ',
  'OM',
  'PA', 'PE', 'PG', 'PH', 'PK', 'PL', 'PS', 'PT', 'PW', 'PY',
  'QA',
  'RO', 'RS', 'RU', 'RW',
  'SA', 'SB', 'SC', 'SD', 'SE', 'SG', 'SI', 'SK', 'SL', 'SM', 'SN', 'SO', 'SR', 'SS', 'ST', 'SV', 'SY', 'SZ',
  'TD', 'TG', 'TH', 'TJ', 'TL', 'TM', 'TN', 'TO', 'TR', 'TT', 'TV', 'TW', 'TZ',
  'UA', 'UG', 'US', 'UY', 'UZ',
  'VA', 'VC', 'VE', 'VN', 'VU',
  'WS',
  'YE',
  'ZA', 'ZM', 'ZW',
];

const FALLBACK_NAMES: Record<string, { fr: string; en: string }> = {
  BE: { fr: 'Belgique', en: 'Belgium' },
  BR: { fr: 'Brésil', en: 'Brazil' },
  CA: { fr: 'Canada', en: 'Canada' },
  CH: { fr: 'Suisse', en: 'Switzerland' },
  DE: { fr: 'Allemagne', en: 'Germany' },
  ES: { fr: 'Espagne', en: 'Spain' },
  FR: { fr: 'France', en: 'France' },
  GB: { fr: 'Royaume-Uni', en: 'United Kingdom' },
  IT: { fr: 'Italie', en: 'Italy' },
  JP: { fr: 'Japon', en: 'Japan' },
  MA: { fr: 'Maroc', en: 'Morocco' },
  US: { fr: 'États-Unis', en: 'United States' },
};

export function isValidCountryCode(code: unknown): code is string {
  return typeof code === 'string' && /^[A-Z]{2}$/.test(code.trim().toUpperCase());
}

export function countryCodeToFlag(code: string | null | undefined): string {
  if (!code || !/^[A-Za-z]{2}$/.test(code)) return '';
  const upper = code.toUpperCase();
  const base = 0x1f1e6;
  const first = base + (upper.charCodeAt(0) - 65);
  const second = base + (upper.charCodeAt(1) - 65);
  return String.fromCodePoint(first, second);
}

export function getCountryName(code: string | null | undefined, lang: Language): string {
  if (!code) return '';
  const upper = code.toUpperCase();
  try {
    if (typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function') {
      const dn = new Intl.DisplayNames([lang], { type: 'region' });
      const resolved = dn.of(upper);
      if (resolved) return resolved;
    }
  } catch {
    // Fallback below
  }
  return FALLBACK_NAMES[upper]?.[lang] ?? upper;
}

export function getCountriesList(lang: Language): CountryOption[] {
  let displayNames: Intl.DisplayNames | null = null;
  try {
    if (typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function') {
      displayNames = new Intl.DisplayNames([lang], { type: 'region' });
    }
  } catch {
    displayNames = null;
  }

  return ISO_COUNTRY_CODES.map((code) => ({
    code,
    name: displayNames?.of(code) ?? FALLBACK_NAMES[code]?.[lang] ?? code,
    flag: countryCodeToFlag(code),
  })).sort((a, b) => a.name.localeCompare(b.name, lang));
}
