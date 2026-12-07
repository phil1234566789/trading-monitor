// BOS der H4/H1/M5 Analyse kommen aus den Ereignissen der Ebene (level.js), nie aus eigener Erkennung: gebrochenes Pivot bis zur Bruchkerze.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, strukturBos } from '../src/chartTechnik/index.ts';

const d = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-2026-10-16.json', import.meta.url)));
const ch = analyzeChain(d);
const asOf = Date.parse('2026-10-16T16:45+02:00') / 1000;

describe('strukturBos', () => {
  for (const tf of ['4H', '1H', 'M5']) {
    it(`${tf}: jeder BOS ist ein bekanntes Pivot der Ebene, gebrochen per Schluss der Bruchkerze`, () => {
      const L = ch.levels[tf];
      const bos = strukturBos(ch, { tf, asOf });
      expect(bos.length).toBeGreaterThan(0);
      for (const b of bos) {
        expect(L.pivots.some(p => p.zeit === b.zeit && p.preis === b.preis && p.typ === b.typ)).toBe(true);
        const k = L.candles.find(c => c.time === b.bis);
        expect(b.typ === 'high' ? k.close > b.preis : k.close < b.preis).toBe(true);
        expect(b.bis + L.sec).toBeLessThanOrEqual(asOf);
      }
    });
  }

  it('M5: der bestätigende BOS nach dem CHoCH 11:30 ist dabei (Schritt 3, marktstruktur.md)', () => {
    const M5 = ch.levels.M5;
    const nachChoch = M5.events.find(e => e.typ === 'bos' && e.level && M5.events.some(c => c.typ === 'choch' && c.zeit < e.zeit && c.richtung === e.richtung));
    expect(nachChoch).toBeTruthy();
    const bos = strukturBos(ch, { tf: 'M5', asOf: nachChoch.knownAt });
    expect(bos.some(b => b.bis === nachChoch.zeit)).toBe(true);
  });
});
