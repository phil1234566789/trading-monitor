// Wächter: Der Trendstart hat in der Lib genau einen Wert. Die Trend-Range der Analyse (Zeichnung, LS-Gültigkeit) beginnt am selben
// Uptrend.low/Downtrend.high, mit dem level.js den Trendwechsel rechnet (marktstruktur.md › CHoCH, Schritt 5), as-of vor dem Bruch.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, strukturAnalyse } from '../src/chartTechnik/index.ts';

const dir = new URL('./fixtures/structure2/', import.meta.url);
const fixtures = fs.readdirSync(dir).filter(f => f.endsWith('.json'));

describe('Trendstart = Start der Trend-Range', () => {
  for (const f of fixtures) {
    it(f, () => {
      const d = JSON.parse(fs.readFileSync(new URL(f, dir)));
      if (!d['5m'] && !d['1h']) return;
      const ch = analyzeChain(d);
      for (const tf of ['1H', 'M5']) {
        const L = ch.levels[tf];
        for (const e of L?.events.filter(x => x.trendende) ?? []) {
          const r = strukturAnalyse(ch, { tf, asOf: e.zeit }).ranges.at(-1);
          expect({ tf, bruch: e.zeit, start: r && { zeit: r.start.zeit, preis: r.start.preis } })
            .toEqual({ tf, bruch: e.zeit, start: e.start });
        }
      }
    });
  }
});
