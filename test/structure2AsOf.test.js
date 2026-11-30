// As-of-Garantie Struktur 2.0: Das Ergebnis zum Zeitpunkt t hängt nur von Kerzen ab, die bis t
// abgeschlossen sind. Volle Daten + asOf = t muss genau dasselbe liefern wie abgeschnittene Daten.
// Sonst sähe Replay/DOB rückwirkende Umfärbungen aus der Zukunft. Nie aufweichen.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, phaseAt, structureContext } from '../src/structure2/structure2.js';

const d = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-2026-10-16.json', import.meta.url)));
const B = s => Date.parse(s) / 1000;
const BAR_SEC = { '1D': 86400, '4h': 14400, '1h': 3600, '15m': 900, '5m': 300 };

// D1-Pivots spätestens nach zwei D1-Kerzen weitergeben; das Modul wartet selbst die Periode 4 ab.
function pivotKnownAt(p) {
  const i = d['1D'].findIndex(c => c.time === p.time);
  return i >= 0 && d['1D'][i + 2] ? d['1D'][i + 2].time + 86400 : Infinity;
}

function truncate(t) {
  const out = { instrument: d.instrument, pivots1D: d.pivots1D.filter(p => pivotKnownAt(p) <= t) };
  for (const [bar, sec] of Object.entries(BAR_SEC)) out[bar] = d[bar].filter(c => c.time + sec <= t);
  return out;
}

describe('Struktur 2.0 as-of', () => {
  const full = analyzeChain(d, { pivots1D: d.pivots1D });
  const zeitpunkte = ['2026-10-16T09:00+02:00', '2026-10-16T11:20+02:00', '2026-10-16T11:40+02:00',
    '2026-10-16T13:10+02:00', '2026-10-16T14:38+02:00', '2026-10-16T15:20+02:00', '2026-10-16T16:25+02:00'];

  for (const s of zeitpunkte) {
    it(`t = ${s.slice(11, 16)}: volle Daten mit asOf = abgeschnittene Daten`, () => {
      const t = B(s);
      const cut = analyzeChain(truncate(t), { pivots1D: truncate(t).pivots1D });
      for (const tf of full.kette) {
        // Jede Stunde der letzten zwei Tage vor t, je Ebene.
        for (let x = t - 48 * 3600; x <= t; x += 3600) {
          expect(phaseAt(full.levels[tf], x, { asOf: t }), `${tf} @ ${x}`).toEqual(phaseAt(cut.levels[tf], x, { asOf: t }));
        }
      }
      for (const tradeRichtung of ['long', 'short']) {
        expect(structureContext(full, { asOf: t, tradeRichtung })).toEqual(structureContext(cut, { asOf: t, tradeRichtung }));
      }
    });
  }

  it('kein Segment ist vor dem Abschluss der Kerzen bekannt, die es begründen', () => {
    for (const tf of full.kette) {
      for (const seg of full.levels[tf].segments) expect(seg.knownAt).toBeGreaterThanOrEqual(seg.von);
    }
  });
});
