// Dateizugriff auf die eingefrorenen Stände „H4 Analyse“ GBP 05.01.–09.02.2026; der Rechenweg liegt in src/structure2Abnahme.js,
// damit der Debugger IST/SOLL der Lib-Doku dieselbe Quelle liest. Gemeinsam für die Tests und scripts/h4AbnahmeFixture.mjs.
import fs from 'node:fs';
import { kerzenAus } from '../src/structure2Abnahme.js';

export { VON, BIS, berlin, replay, chartKerzen, zeitpunkte, kette, analyse, stand, abweichungen } from '../src/structure2Abnahme.js';

const DIR = new URL('./fixtures/structure2/', import.meta.url);
export const KERZEN_DATEI = new URL('gbpusd-h4-abnahme-kerzen.json', DIR);
export const STAND_DATEI = new URL('gbpusd-h4-abnahme-stand.json', DIR);

export const ladeKerzen = () => kerzenAus(JSON.parse(fs.readFileSync(KERZEN_DATEI)));
