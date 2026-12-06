// Spezifikationstest Struktur 2.0, Trendstart auf M5/1H (marktstruktur.md › CHoCH, Schritt 5). Nie aufweichen.
// Philip (Bug): „es gibt einen uptrend mit uptrend.low 03.12. 05:40 bis uptrend.high 03.12. 11:00 · das uptrend.low
// wird durch die 15:40 Kerze gebrochen · IST: der algo zeigt korrektur an · SOLL: downtrend“.
// Philip zu Regel 1 (Docht-Sweep verschiebt den Trendstart) und Regel 2 (Schluss dahinter beendet den Trend): „go für 1 und 2“.
// Kerzen: EURUSD M5 aus fxcm_candles, nur geschlossene bis 03.12. 16:05 Berlin (MEZ, +01:00).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, phaseAt } from '../src/chartTechnik/index.ts';

const d = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/eurusd-2026-12-03.json', import.meta.url)));
const B = s => Date.parse(`2026-12-03T${s}+01:00`) / 1000;
const M5 = analyzeChain(d, { chain: ['M5'] }).levels.M5;
const at = (t, asOf) => phaseAt(M5, B(t), { asOf: B(asOf) });

describe('EUR M5 03.12.2026: Schluss unter dem Uptrend.low beendet den Uptrend', () => {
  it('Uptrend ab 05:40 steht vor dem Bruch', () => {
    expect(at('10:30', '15:40')).toMatchObject({ phase: 'up', richtung: 'up' });
  });

  it('Regel 1: Docht-Sweeps ohne Schluss darunter schieben das Uptrend.low mit', () => {
    // 15:35 schließt 1,08135: vor dem Bruch ist noch Uptrend (Korrektur ab 11:00), kein Wechsel.
    expect(at('15:35', '15:40').richtung).toBe('up');
    // 09:20 und 10:10 (1,08107) wie im Entscheid; danach stechen 15:00 (1,08103) und 15:05 (1,08101) noch tiefer, Schlüsse darüber.
    const ende = M5.events.find(e => e.typ === 'choch' && e.trendende && e.zeit === B('15:40'));
    expect(ende?.start).toEqual({ zeit: B('15:05'), preis: 1.08101 });
  });

  it('Regel 2: 15:40 schließt 1,08096 darunter → Downtrend rückwirkend ab dem Uptrend-Extrem 11:00, ohne BOS', () => {
    for (const t of ['11:00', '13:00', '15:35', '16:00']) expect(at(t, '16:05')).toMatchObject({ phase: 'down', richtung: 'down' });
    // 15:40–15:50 ist der Rücklauf vom neuen Tief 15:40 (Korrekturregel), danach wieder Abwärts.
    expect(at('15:40', '16:05')).toMatchObject({ phase: 'korrektur', richtung: 'down' });
    expect(at('10:55', '16:05').richtung).toBe('up');
    // Kausal: schon nach Schluss der 15:40-Kerze, nicht erst später.
    expect(at('15:40', '15:45').phase).toBe('down');
  });
});
