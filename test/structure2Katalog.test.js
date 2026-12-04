// Spezifikationstests Struktur 2.0: die 15 Schemata aus dem Pseudochart-Tab „Struktur-Katalog“
// (Long-Seite wie gezeichnet + gespiegelt). Geprüft wird nur mitten in den Bändern, nie an der
// Kante, weil die Skizzen die Kanten von Hand setzen. Vorlauf (x < 0) baut nur den Kontext auf,
// den das Bild voraussetzt (Trend und Protected Pivot links vom Bildrand). Nie aufweichen.
import { describe, it, expect } from 'vitest';
import { analyzeLevel, analyzeChain, phaseAt, structureContext, zielErreicht } from '../src/structure2/structure2.js';
import { candlesFromPts, timeAtX, mirrorPts, mirrorPhase } from './helpers/structure2Synthetic.js';
import { aggregateCandles as aggregate } from '../src/chartTechnik/index.ts';

const END = Number.POSITIVE_INFINITY;
const M5 = { barsPerX: 2, barSec: 300 };

// Eine Ebene: M5-Kerzen direkt aus dem Schema.
function singleLevel(pts, mirror, extra = [], wick = 5) {
  const p = mirror ? mirrorPts(pts) : pts;
  const ex = mirror ? extra.map(([x, o, h, l, c]) => [x, 100 - o, 100 - l, 100 - h, 100 - c]) : extra;
  return analyzeLevel(candlesFromPts(p, { ...M5, extra: ex, wick }), { tf: 'M5' });
}
const ph = (level, x, live, opts = M5) => {
  const t = timeAtX(x, opts);
  return phaseAt(level, t, { asOf: live ? t + opts.barSec : END });
};
const exp = (phase, mirror) => (mirror ? mirrorPhase(phase) : phase);

// Zwei Ebenen: H1 eigene Kerzen (1 Bar je x), M5 12 Bars je x; beide auf derselben Zeitachse.
const H1X = { barsPerX: 1, barSec: 3600 };
const M5X = { barsPerX: 12, barSec: 300 };
function twoLevels({ m5, h1, zones = [], m5Wick = 1, h1Wick = 1 }, mirror) {
  const mp = mirror ? mirrorPts(m5) : m5, hp = mirror ? mirrorPts(h1) : h1;
  const z = zones.map(({ dir, bottom, top, x }) => (mirror
    ? { dir: -dir, bottom: 100 - top, top: 100 - bottom, startTime: timeAtX(x, H1X), tf: '1H' }
    : { dir, bottom, top, startTime: timeAtX(x, H1X), tf: '1H' }));
  return analyzeChain(
    { '1h': candlesFromPts(hp, { ...H1X, wick: h1Wick }), '5m': candlesFromPts(mp, { ...M5X, wick: m5Wick }) },
    { chain: ['1H', 'M5'], zones: z },
  );
}
const ph2 = (chain, tf, x, live) => {
  const t = timeAtX(x, M5X);
  return phaseAt(chain.levels[tf], t, { asOf: live ? t + 300 : END });
};

for (const mirror of [false, true]) {
  const seite = mirror ? 'Short (gespiegelt)' : 'Long';

  describe(`Struktur-Katalog · Eine Ebene · ${seite}`, () => {
    it('1 · Aufwärtstrend: HH, HL, BOS, Protected Low', () => {
      const pts = [[0, 15], [14, 48], [24, 32], [42, 70], [52, 54], [70, 88], [80, 74], [96, 94]];
      const lv = singleLevel(pts, mirror);
      for (const x of [40, 60, 90]) {
        expect(ph(lv, x, false).phase).toBe(exp('up', mirror));
        expect(ph(lv, x, true).phase).toBe(exp('up', mirror));
      }
      // Protected Low = HL, aus dem der letzte BOS kam (x = 80).
      expect(ph(lv, 96, true).protected.zeit).toBe(timeAtX(80, M5));
    });

    it('2 · Korrektur: Protected Low hält', () => {
      const pts = [[0, 15], [14, 46], [24, 30], [34, 58], [38, 50], [48, 74], [56, 58], [61, 64], [70, 40], [75, 50], [80, 36], [96, 90]];
      const lv = singleLevel(pts, mirror);
      // Bruch des internen HL ist ein CHoCH (das HL 50 ist Protected Low, aus ihm kam das HH 74):
      // live unbestätigt; der Bruch des Rücklauf-LH macht den Gegenschenkel rückwirkend zur Korrektur.
      expect(ph(lv, 45, false).phase).toBe(exp('up', mirror));
      expect(ph(lv, 74, true).phase).toBe('unbestaetigt');
      for (const x of [60, 75]) expect(ph(lv, x, false).phase).toBe('korrektur');
      expect(ph(lv, 97, false).phase).toBe(exp('up', mirror));
      expect(ph(lv, 97, true).phase).toBe(exp('up', mirror));
    });

    it('3 · Trendwechsel unbestätigt, dann gescheitert → rückwirkend Korrektur', () => {
      const pts = [[0, 15], [14, 46], [24, 30], [42, 76], [54, 22], [62, 44], [70, 30], [90, 88]];
      const lv = singleLevel(pts, mirror);
      expect(ph(lv, 36, true).phase).toBe(exp('up', mirror));
      for (const x of [60, 68]) expect(ph(lv, x, true).phase).toBe('unbestaetigt');
      expect(ph(lv, 92, true).phase).toBe(exp('up', mirror));
      // Rückwirkend: keine Fake-Phase, der Gegenschenkel (altes HH bis Tief) war eine Korrektur.
      for (const x of [46, 52]) expect(ph(lv, x, false).phase).toBe('korrektur');
      expect(ph(lv, 92, false).phase).toBe(exp('up', mirror));
    });

    it('4 · Trendwechsel bestätigt: CHoCH, LH, BOS → rückwirkend ab dem alten HH', () => {
      const pts = [[0, 15], [14, 46], [24, 32], [40, 80], [54, 24], [62, 48], [80, 10], [94, 22]];
      const lv = singleLevel(pts, mirror);
      expect(ph(lv, 36, true).phase).toBe(exp('up', mirror));
      expect(ph(lv, 60, true).phase).toBe('unbestaetigt');
      // Korrektur-Regel 01.12.: vom neuen Extrem bei x = 80 bis zum Gegen-Pivot ist Korrektur.
      expect(ph(lv, 85, true).phase).toBe('korrektur');
      expect(ph(lv, 36, false).phase).toBe(exp('up', mirror));
      for (const x of [45, 60]) expect(ph(lv, x, false).phase).toBe(exp('down', mirror));
      expect(ph(lv, 85, false).phase).toBe('korrektur');
    });

    it('5 · Konsolidierung (Pivots innerhalb 0,25 ATR) mit Ausbruch per Schluss', () => {
      const pts = [[0, 15], [18, 70], [28, 44], [38, 71], [48, 45], [58, 69], [68, 46], [88, 92]];
      const lv = singleLevel(pts, mirror);
      for (const x of [50, 70]) expect(ph(lv, x, false).phase).toBe('konsolidierung');
      expect(ph(lv, 70, true).phase).toBe('konsolidierung');
      expect(ph(lv, 92, false).phase).toBe(exp('up', mirror));
      expect(ph(lv, 92, true).phase).toBe(exp('up', mirror));
    });

    it('6 · LQ-Sweep: Docht drüber, Schluss drunter ändert die Phase nicht', () => {
      const pts = [[0, 20], [16, 55], [28, 35], [44, 70], [56, 50], [66, 66], [74, 64], [86, 52], [96, 60]];
      // Docht 3: HL 50 und 52 sind im Bild verschiedene Tiefs, nicht ≈ (Toleranz ~1,5 statt 2,5).
      const lv = singleLevel(pts, mirror, [[70, 66, 79, 64, 67]], 3);
      for (const x of [60, 90]) {
        expect(ph(lv, x, false).phase).toBe(exp('up', mirror));
        expect(ph(lv, x, true).phase).toBe(exp('up', mirror));
      }
      // Korrektur-Regel 01.12.: Rücklauf vom Extrem bei x = 66 bis zum Tief ist Korrektur, der Sweep ändert daran nichts.
      for (const live of [false, true]) expect(ph(lv, 72, live).phase).toBe('korrektur');
      const t70 = timeAtX(70, M5);
      expect(lv.events.some(e => e.typ === 'sweep' && e.zeit === t70)).toBe(true);
      expect(lv.events.some(e => e.typ === 'bos' && e.zeit === t70)).toBe(false);
    });
  });

  describe(`Struktur-Katalog · H1 gegen M5 · ${seite}`, () => {
    it('7 · M5 mit dem H1-Trend', () => {
      const pre = [[-40, 30], [-30, 5], [-18, 40], [-8, 20]];
      const pts = [[0, 25], [12, 45], [20, 36], [34, 58], [42, 49], [56, 72], [64, 62], [80, 86], [88, 78], [98, 92]];
      const ch = twoLevels({ m5: [...pre, ...pts], h1: [...pre, ...pts] }, mirror);
      for (const x of [50, 90]) {
        expect(ph2(ch, '1H', x, false).phase).toBe(exp('up', mirror));
        expect(ph2(ch, 'M5', x, false).phase).toBe(exp('up', mirror));
        expect(ph2(ch, 'M5', x, true).phase).toBe(exp('up', mirror));
      }
    });

    it('8 · M5 kippt abwärts, H1 bleibt Korrektur, solange ihr Protected Low hält', () => {
      // Vorlauf: H1 aufwärts mit HL 22 (Protected Low). M5 bekommt im Schenkel zum Hoch ein eigenes HL (58).
      const pre = [[-40, 40], [-30, 8], [-20, 60], [-10, 22]];
      const pts = [[12, 90], [22, 70], [28, 78], [40, 55], [48, 64], [60, 42], [68, 50], [80, 34], [94, 40]];
      const ch = twoLevels({ m5: [...pre, [0, 40], [4, 66], [7, 58], ...pts], h1: [...pre, [0, 40], ...pts] }, mirror);
      expect(ph2(ch, '1H', 5, false).phase).toBe(exp('up', mirror));
      for (const x of [30, 50, 70, 90]) expect(ph2(ch, '1H', x, false).phase).toBe('korrektur');
      expect(ph2(ch, '1H', 90, true).phase).toBe('korrektur');
      // M5: CHoCH ~39, BOS ~53,5 → bestätigt, rückwirkend ab dem Hoch bei x = 12.
      expect(ph2(ch, 'M5', 45, true).phase).toBe('unbestaetigt');
      expect(ph2(ch, 'M5', 60, true).phase).toBe(exp('down', mirror));
      for (const x of [30, 50]) expect(ph2(ch, 'M5', x, false).phase).toBe(exp('down', mirror));
      // Korrektur-Regel 01.12.: Rücklauf vom neuen M5-Extrem bei x = 80.
      expect(ph2(ch, 'M5', 90, false).phase).toBe('korrektur');
    });

    it('9 · Drehung am POI: Korrektur vorbei, Long mit dem Trend', () => {
      const pre = [[-40, 30], [-30, 10], [-20, 50], [-10, 20]];
      const pts = [[0, 88], [12, 62], [18, 70], [30, 44], [36, 56], [46, 33], [56, 60], [62, 50], [80, 84], [90, 76], [98, 90]];
      const ch = twoLevels({
        m5: [...pre, [-5, 60], [-3, 52], ...pts], h1: [...pre, ...pts],
        zones: [{ dir: 1, bottom: 28, top: 40, x: -8 }],
      }, mirror);
      for (const x of [30, 40]) expect(ph2(ch, '1H', x, false).phase).toBe('korrektur');
      for (const x of [70, 90]) expect(ph2(ch, '1H', x, false).phase).toBe(exp('up', mirror));
      expect(ph2(ch, 'M5', 20, false).phase).toBe(exp('down', mirror));
      for (const x of [70, 90]) expect(ph2(ch, 'M5', x, false).phase).toBe(exp('up', mirror));
      expect(ph2(ch, 'M5', 70, true).phase).toBe(exp('up', mirror));
      // Korrektur-Regel 01.12.: live nach dem bestätigten Extrem bei x = 80 Korrektur, bis das Gegen-Pivot steht.
      expect(ph2(ch, 'M5', 90, true).phase).toBe('korrektur');
      const ctx = structureContext(ch, { asOf: timeAtX(64, M5X), tradeRichtung: mirror ? 'short' : 'long' });
      expect(ctx.klasse).toBe('trend');
      expect(ctx.bosDa).toBe(true);
      expect(ctx.drehung).not.toBeNull();
    });

    it('10 · Countertrend gegen H1: BOS Pflicht, Ziel nähere Kante des HTF-OB', () => {
      const pre = [[-40, 99], [-30, 70], [-20, 96], [-10, 62]];
      const pts = [[0, 92], [14, 60], [20, 68], [34, 40], [40, 50], [50, 30], [58, 54], [64, 46], [82, 72], [94, 62]];
      const ch = twoLevels({
        m5: [...pre, ...pts],
        // H1 grober: ihr LH (80) liegt über dem Ziel, damit H1 Korrektur bleibt wie im Bild.
        h1: [...pre, [0, 92], [14, 60], [22, 80], [50, 30], [82, 72], [94, 62]],
        zones: [{ dir: 1, bottom: 28, top: 40, x: -8 }, { dir: -1, bottom: 72, top: 86, x: 10 }],
      }, mirror);
      for (const x of [30, 45]) expect(ph2(ch, '1H', x, false).phase).toBe(exp('down', mirror));
      for (const x of [70, 90]) expect(ph2(ch, '1H', x, false).phase).toBe('korrektur');
      expect(ph2(ch, 'M5', 30, false).phase).toBe(exp('down', mirror));
      expect(ph2(ch, 'M5', 70, false).phase).toBe(exp('up', mirror));
      // Korrektur-Regel 01.12.: Rücklauf vom M5-Extrem bei x = 82.
      expect(ph2(ch, 'M5', 90, false).phase).toBe('korrektur');
      const ctx = structureContext(ch, { asOf: timeAtX(66, M5X), tradeRichtung: mirror ? 'short' : 'long' });
      expect(ctx.klasse).toBe('countertrend');
      expect(ctx.bosPflicht).toBe(true);
      expect(ctx.bosDa).toBe(true);
      expect(ctx.zielTyp).toBe('htf_ob');
      expect(ctx.ziel.preis).toBe(mirror ? 100 - 72 : 72);
    });

    it('11 · M5 bricht das H1-Protected-Low: H1 kippt erst mit eigener Struktur', () => {
      const pre = [[-40, 40], [-30, 10], [-20, 60], [-10, 30]];
      const pts = [[0, 85], [14, 60], [20, 66], [34, 40], [40, 48], [54, 22], [62, 34], [70, 52], [80, 38], [84, 44], [96, 14]];
      const ch = twoLevels({
        m5: [...pre, [-6, 70], [-3, 62], ...pts],
        h1: [...pre, [0, 85], [54, 22], [70, 52], [96, 14]],
      }, mirror);
      expect(ph2(ch, '1H', 30, true).phase).toBe('korrektur');
      for (const x of [60, 80]) expect(ph2(ch, '1H', x, true).phase).toBe('unbestaetigt');
      expect(ph2(ch, '1H', 95, true).phase).toBe(exp('down', mirror));
      // Rückwirkend ab dem H1-Hoch.
      for (const x of [30, 60]) expect(ph2(ch, '1H', x, false).phase).toBe(exp('down', mirror));
      for (const x of [30, 95]) expect(ph2(ch, 'M5', x, false).phase).toBe(exp('down', mirror));
      // M5-Gegenschenkel 54–70 scheitert (CHoCH ohne BOS) → rückwirkend Korrektur im M5-Abwärtstrend.
      expect(ph2(ch, 'M5', 60, false)).toMatchObject({ phase: 'korrektur', richtung: exp('down', mirror) });
    });

    it('12 · gleiche Pivots sind normale Struktur, M5 wie 1H unbestätigt', () => {
      const pre = [[-40, 77], [-30, 31], [-20, 76], [-10, 31]];
      const pts = [[0, 30], [10, 50], [16, 42], [28, 76], [36, 62], [40, 70], [52, 32], [58, 40], [64, 52], [70, 44], [76, 53], [82, 45], [88, 52], [94, 46], [100, 51]];
      // Breitere Dochte, damit 0,25 ATR die ≈-Pivots (Abstand 1) auf beiden Ebenen als gleich trifft.
      const ch = twoLevels({ m5: [...pre, ...pts], h1: [...pre, ...pts], m5Wick: 5, h1Wick: 2 }, mirror);
      // Keine Konsolidierung auf 1H (Philip, 01.12.) und M5 (Philip, Brain-Task m5-analyse…): ohne Ausbruch bleibt der CHoCH unbestätigt.
      for (const x of [50, 80]) expect(ph2(ch, '1H', x, false).phase).toBe('unbestaetigt');
      expect(ph2(ch, 'M5', 90, false).phase).toBe('unbestaetigt');
      expect(ph2(ch, 'M5', 90, true).phase).toBe('unbestaetigt');
    });

    it('13 · Live-Kante: H1 liest M5 mit, bis das H1-Pivot steht', () => {
      const pts = [[0, 20], [30, 62], [50, 44], [56, 56], [60, 50], [68, 72], [74, 62], [80, 66], [88, 54], [96, 58]];
      const p = mirror ? mirrorPts(pts) : pts;
      const m5 = candlesFromPts(p, { barsPerX: 2, barSec: 300, wick: 1 });
      const ch = analyzeChain({ '1h': aggregate(m5, 3600), '5m': m5 }, { chain: ['1H', 'M5'] });
      const t68 = timeAtX(68, M5), t74 = timeAtX(74, M5);
      // Bei x = 74 ist das H1-Hoch noch kein bestätigtes Pivot (Fraktal 2/2 braucht zwei H1-Kerzen danach).
      const known = ch.levels['1H'].pivots.filter(pv => pv.knownAt <= t74 + 300);
      expect(known.some(pv => pv.zeit === Math.floor(t68 / 3600) * 3600)).toBe(false);
      const live = phaseAt(ch.levels['1H'], t74, { asOf: t74 + 300 });
      expect(live.status).toBe('live');
      expect(live.quelle).toBe('M5');
      // Am Ende steht das H1-Pivot.
      expect(ch.levels['1H'].pivots.some(pv => pv.zeit === Math.floor(t68 / 3600) * 3600)).toBe(true);
    });
  });

  describe(`Struktur-Katalog · Kette und Dealing Range · ${seite}`, () => {
    it('14 · Ebenenkette 4H → 1H → M5 ist Konfiguration', () => {
      const m5 = candlesFromPts([[0, 50], [50, 60], [100, 40]], { barsPerX: 288, barSec: 300, wick: 1 });
      const bars = { '4h': aggregate(m5, 14400), '1h': aggregate(m5, 3600), '15m': aggregate(m5, 900), '5m': m5 };
      expect(analyzeChain(bars).kette).toEqual(['4H', '1H', 'M5']);
      expect(Object.keys(analyzeChain(bars).levels)).toEqual(['4H', '1H', 'M5']);
      expect(analyzeChain(bars, { chain: ['4H', 'M15', 'M5'] }).kette).toEqual(['4H', 'M15', 'M5']);
    });

    it('15 · Dealing Range: Ziel ist die nähere Kante des nächsten POI, Touch beendet sie', () => {
      const pts = [[0, 70], [12, 40], [18, 48], [30, 24], [36, 32], [44, 16], [52, 40], [58, 32], [66, 50], [72, 44], [86, 74], [96, 66]];
      const p = mirror ? mirrorPts(pts) : pts;
      const m5 = candlesFromPts(p, { ...M5X, wick: 1 });
      const zone = mirror
        ? { dir: 1, bottom: 100 - 90, top: 100 - 74, startTime: timeAtX(-20, H1X), tf: '1H' }
        : { dir: -1, bottom: 74, top: 90, startTime: timeAtX(-20, H1X), tf: '1H' };
      const ch = analyzeChain({ '1h': aggregate(m5, 3600), '5m': m5 }, { chain: ['1H', 'M5'], zones: [zone] });
      const richtung = mirror ? 'short' : 'long';
      const vorher = structureContext(ch, { asOf: timeAtX(60, M5X), tradeRichtung: richtung });
      expect(vorher.ziel.preis).toBe(mirror ? 100 - 74 : 74);
      expect(vorher.ziel.erreicht).toBe(false);
      // Das Ziel der Dealing Range bleibt ab dem POI fest; der Touch bei x = 86 beendet sie.
      const nachher = zielErreicht(ch, vorher.ziel, { tradeRichtung: richtung, ab: vorher.zielRef, asOf: timeAtX(90, M5X) });
      expect(nachher.erreicht).toBe(true);
      expect(nachher.erreichtZeit).toBeGreaterThanOrEqual(timeAtX(85, M5X));
    });
  });
}
