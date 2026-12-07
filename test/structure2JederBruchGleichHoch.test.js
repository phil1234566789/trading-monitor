// Spezifikationstest Variante jederBos (M5), EUR 24.11.2026, Replay 16:10 Berlin (MEZ, +01:00). Nie aufweichen.
// Quelle „nur BOS“: Philip auf die Frage, ob auch ein main-CHoCH den Trend wechselt: „Nein, nur BOS“.
// Der Schluss 16:05 unter das Tief 15:30 ist auf main ein CHoCH, kein BOS: Der Uptrend ab 08:00 bleibt.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, strukturAnalyse, strukturBos } from '../src/chartTechnik/index.ts';

const d = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/eurusd-2026-12-03.json', import.meta.url)));
const B = s => Date.parse(`2026-11-24T${s}+01:00`) / 1000;
const ch = analyzeChain(d);
const ranges = strukturAnalyse(ch, { tf: 'M5', asOf: B('16:10') }).ranges;
const bos = strukturBos(ch, { tf: 'M5', asOf: B('16:10') });

describe('EUR M5 24.11.2026, Replay 16:10: CHoCH 16:05 wechselt den Trend nicht', () => {
  it('kein Downtrend: letzte Range ist der Uptrend ab dem Tief 08:00', () => {
    expect(ranges.at(-1)).toMatchObject({ richtung: 'up', start: { typ: 'low', zeit: B('08:00') } });
  });

  it('letzter BOS ist BOS-9 am Hoch 15:20 (Bruch 15:35), um 16:05 kein BOS', () => {
    expect(bos.at(-1)).toMatchObject({ typ: 'high', zeit: B('15:20'), bis: B('15:35'), nr: 9 });
    expect(bos.some(b => b.bis === B('16:05'))).toBe(false);
  });
});
