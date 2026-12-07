// Spec (Philip 04.12.2026): „h4 / h1: das ist HTF, da ignorieren wir die spread hour · M5: also M5 orderblöcke von der Spread
// hour brauch ich nicht, das ich fachlich einfach nicht korrekt, da liegen keine orders“ und „JEDE OB soll GLEICH behandelt
// werden, durch die lib“. Nicht ohne Philip ändern.
import { describe, expect, it } from 'vitest';
import { detectOrderBlocks, detectOrderBlocksWithEdge, htfObCandles, markIgnoredCandles, orderBlockLifecycle } from '../src/chartTechnik/index.ts';

// EURUSD-Sessions wie in der DB (Spread Hour 23:00–00:00, Asia 00:00–07:00 Berlin); Dezember = CET (UTC+1).
const SESSIONS = [{ fromMinutes: 1380, toMinutes: 0, days: [1, 2, 3, 4, 5], ignoreLiquidity: true, highLowRelevant: true },
  { fromMinutes: 0, toMinutes: 420, days: [1, 2, 3, 4, 5], ignoreLiquidity: false, highLowRelevant: true }];
const mark = (rows) => htfObCandles(markIgnoredCandles(rows, SESSIONS, () => 60), SESSIONS, () => 60);
const c = (time, open, high, low, close) => ({ time, open, high, low, close });

// EURUSD 1H, FXCM-Archiv, 02.12.2026 17:00 – 03.12.2026 03:00 Berlin.
const EUR_H1 = [
  c(1796227200, 1.08554, 1.08554, 1.08312, 1.08341), c(1796230800, 1.08341, 1.08442, 1.08337, 1.08402),
  c(1796234400, 1.08402, 1.08435, 1.08341, 1.0835), c(1796238000, 1.0835, 1.08382, 1.08338, 1.08373),
  c(1796241600, 1.08373, 1.084, 1.08362, 1.08373), c(1796245200, 1.08373, 1.08381, 1.0835, 1.08372),
  c(1796248800, 1.08372, 1.08409, 1.08338, 1.08372), // 23:00 Berlin, Spread Hour
  c(1796252400, 1.08372, 1.08436, 1.08361, 1.08435), c(1796256000, 1.08435, 1.08435, 1.08325, 1.08325),
  c(1796259600, 1.08325, 1.08328, 1.08248, 1.08319), c(1796263200, 1.08319, 1.08334, 1.08242, 1.08271),
];

describe('Spread Hour bei OBs: nur bis M5, auf 1H/4H zählt jede Kerze (Lib)', () => {
  it('EURUSD 1H-OB 03.12.2026 01:00 Berlin entsteht trotz Spread-Hour-Kerze im Fenster', () => {
    const rows = mark(EUR_H1);
    expect(rows.find((r) => r.time === 1796248800).ignored).toBe(true);
    // Philips Box: Top 1,08436 (Asia-Hoch an C1, ab Asia-Ende 07:00) / Bottom 1,08361.
    const ob = detectOrderBlocksWithEdge(rows, '1H', true).find((z) => z.startTime === 1796256000);
    expect(ob).toMatchObject({ dir: -1, top: 1.08435, bottom: 1.08361, edge: { price: 1.08436, knownAt: 1796277600 } });
  });

  // M5-Bull-FVG: ohne ignored-Kerze im Fenster ein OB, mit ignored-Kerze keiner.
  const M5 = [c(0, 1.1, 1.1005, 1.0995, 1.1), c(300, 1.1, 1.1004, 1.0996, 1.1003), c(600, 1.1003, 1.1003, 1.0998, 1.1002),
    c(900, 1.1002, 1.1025, 1.1001, 1.1024), c(1200, 1.1024, 1.103, 1.1015, 1.1028)];
  it('M5-OB mit Spread-Hour-Kerze im Fenster entsteht weiterhin nicht', () => {
    expect(detectOrderBlocks(M5, '5m', true, 0.0001)).toHaveLength(1);
    expect(detectOrderBlocks(M5.map((x, i) => (i === 2 ? { ...x, ignored: true } : x)), '5m', true, 0.0001)).toHaveLength(0);
  });

  // 1H-Bull-OB (Top 1.1004, Bottom 1.0998), danach eine Spread-Hour-Kerze, deren Docht die Unterkante erreicht.
  const H1 = [c(0, 1.1, 1.1005, 1.0995, 1.1), c(3600, 1.1, 1.1004, 1.0996, 1.1003), c(7200, 1.1003, 1.1025, 1.0998, 1.1024),
    c(10800, 1.1024, 1.104, 1.1015, 1.1038), c(14400, 1.1038, 1.1039, 1.1030, 1.1035)];
  const killer = c(18000, 1.1035, 1.1036, 1.0997, 1.1030);
  it('1H-Kerze in der Spread Hour, die die OB-Kante erreicht, tötet den OB', () => {
    const rows = [...H1, { ...killer, ignored: true }];
    const [ob] = detectOrderBlocks(rows, '1H', true);
    expect(ob).toMatchObject({ dir: 1, top: 1.1004, bottom: 1.0998, invalidated: true, endTime: 18000 });
    expect(orderBlockLifecycle(ob, rows, { from: 10800 })).toMatchObject({ state: 'invalidated', brokenAt: 18000 });
    // Feinere Kerzen prüfen einen 1H-OB: maßgeblich ist der TF des OB (zoneSec), nicht der Kerzen.
    const m5 = [c(17700, 1.1035, 1.1036, 1.103, 1.1033), { ...c(18000, 1.1033, 1.1034, 1.0997, 1.103), ignored: true }];
    expect(orderBlockLifecycle(ob, m5, { zoneSec: 3600 }).brokenAt).toBe(18000);
    expect(orderBlockLifecycle(ob, m5).brokenAt).toBe(null); // ohne zoneSec: M5-OB, Spread Hour zählt nicht
  });
});
