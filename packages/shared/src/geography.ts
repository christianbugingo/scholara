export const countryGroups = {
  AFRICA:
    'DZ AO BJ BW BF BI CV CM CF TD KM CG CD CI DJ EG GQ ER SZ ET GA GM GH GN GW KE LS LR LY MG MW ML MR MU MA MZ NA NE NG RW ST SN SC SL SO ZA SS SD TZ TG TN UG ZM ZW RE YT SH EH IO TF',
  EUROPE:
    'AL AD AT BY BE BA BG HR CY CZ DK EE FO FI FR DE GI GR GG VA HU IS IE IM IT JE LV LI LT LU MT MD MC ME NL MK NO PL PT RO RU SM RS SK SI ES SJ SE CH UA GB AX',
  ASIA: 'AF AM AZ BH BD BT BN KH CN GE HK IN ID IR IQ IL JP JO KZ KW KG LA LB MO MY MV MN MM NP KP OM PK PS PH QA SA SG KR LK SY TW TJ TH TL TR TM AE UZ VN YE',
  NORTH_AMERICA:
    'AI AG AW BS BB BZ BM BQ VG CA KY CR CU CW DM DO SV GL GD GP GT HT HN JM MQ MX MS NI PA PM PR BL KN LC MF VC SX TT TC US VI',
  SOUTH_AMERICA: 'AR BO BR CL CO EC FK GF GY PY PE SR UY VE GS',
  OCEANIA:
    'AS AU CX CC CK FJ PF GU HM KI MH FM NR NC NZ NU NF MP PW PG PN WS SB TK TO TV UM VU WF',
  GLOBAL: 'AQ BV',
} as const;
export type CountryRegion = keyof typeof countryGroups;
export const countryRegionMap = new Map<string, CountryRegion>(
  Object.entries(countryGroups).flatMap(([region, codes]) =>
    codes.split(' ').map((code) => [code, region as CountryRegion] as const),
  ),
);
export const countryCodes = [...countryRegionMap.keys()].sort();

const names = new Intl.DisplayNames(['en'], { type: 'region' });
export function countryName(code: string) {
  return code === 'TR' ? 'Türkiye' : (names.of(code) ?? code);
}
export function readableSlug(value: string) {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}
export const countries = countryCodes
  .map((code) => ({
    code,
    name: countryName(code),
    slug: readableSlug(countryName(code)),
  }))
  .sort((a, b) => a.name.localeCompare(b.name, 'en'));
export function findCountry(value: string) {
  const key = readableSlug(value);
  return countries.find(
    (c) =>
      c.code.toLowerCase() === value.toLowerCase() ||
      c.slug === key ||
      readableSlug(c.name) === key ||
      (c.code === 'TR' && key === 'turkey') ||
      (c.code === 'US' && ['usa', 'united-states-of-america'].includes(key)) ||
      (c.code === 'GB' && ['uk', 'great-britain'].includes(key)),
  );
}
export function countrySlug(code: string) {
  return countries.find((c) => c.code === code)?.slug ?? readableSlug(code);
}
