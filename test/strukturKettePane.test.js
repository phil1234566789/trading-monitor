// Pane-Kette == Lauf-Kette: das Struktur-2.0-Pane lädt seine Kerzen über strukturKetteLaden und bekommt je Stand dieselbe Kette, die
// tradeSetup3Suche().kette dem Lauf gibt, auch rückwärts gefragt und mit Nachladen. Gold 12.05.2026 (Fixture top-down-wurzel).
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { strukturAnalyse, m5Suchrichtung, internRanges, kettenVerlauf, strukturBos, internBos, buildPaneRows, chartPivots } from '../src/chartTechnik/index.ts';
import { replayDaten } from './helpers/replay.js';
import { fakeIndexedDb } from './helpers/fakeIndexedDb.js';

const { asOf: ENDE, instrument, ...roh } = JSON.parse(readFileSync(new URL('./fixtures/top-down-wurzel/xau-2026-05-12.json', import.meta.url), 'utf8'));
const abrufe = [];
vi.stubGlobal('indexedDB', fakeIndexedDb()); // echter Cache-Weg (candleCache.fetchCandleRangeCached)
vi.mock('../src/forexCandles.js', () => ({
  fetchArchivedRange: async (sym, bar, von, bis) => { abrufe.push(['range', bar, von, bis]); return roh[bar].filter(c => c.time >= von && c.time <= bis); },
  fetchInitialCandles: async (sym, bar, count, toMs) => { abrufe.push(['rest', bar]); return roh[bar].filter(c => c.time <= toMs / 1000).slice(-count); },
}));
const { strukturKetteLader } = await import('../src/strukturKetteLaden.js');
const { tradeSetup3Suche } = await import('../src/tradeSetup3.js');
const { berlinOffsetMinutes } = await import('../src/berlinTime.js');
const { strukturPaneSicht } = await import('../src/strukturPaneSicht.js');
const { analysePivots } = await import('../src/composables/usePriceChartStructure2.js');

const OHNE = new Set(['candles', 'child', 'levels', 'parent']);
const json = x => JSON.stringify(x, (k, v) => (OHNE.has(k) ? undefined : v));
const TFS = ['4H', '1H', 'M5'];
const bild = (ch, T) => json({ a: TFS.map(tf => strukturAnalyse(ch, { tf, asOf: T })), such: m5Suchrichtung(ch, { asOf: T }),
  w: [ch.levels['1H'].wurzel, ch.levels.M5.wurzel], intern: TFS.map(tf => internRanges(ch, { tf, asOf: T })) });
// Was das Pane außerdem zeichnet: Zeilen, Pivots, BOS. Der Lader hält Kerzen bis jetzt, im Replay also auch nach T.
const zeichnung = (ch, T) => json({ rows: buildPaneRows(ch, { asOf: T, from: T - 3 * 86400 }), pivots: TFS.map(tf => chartPivots(ch.levels[tf], { asOf: T })),
  bos: TFS.map(tf => [strukturBos(ch, { tf, asOf: T }), internBos(ch, { tf, asOf: T })]) });

const lauf = tradeSetup3Suche({ symbol: instrument, candles: { ...roh, '1m': roh['5m'] }, sessions: [] });
const U = s => Date.parse(s) / 1000;
// Vor, zurück vor den letzten Stand, dann eine M5-Kerze weiter (Nachladen nur des Rests).
const STÄNDE = [U('2026-05-07T21:05Z'), U('2026-05-11T22:00Z'), U('2026-05-08T09:30Z'), U('2026-05-11T22:05Z'), ENDE];

describe('Struktur-2.0-Pane: dieselbe Kette wie der Lauf', () => {
  it('je Stand gleich (live: jetzt = Stand, Rest nachgeladen), früherer Stand ohne neuen Abruf', async () => {
    let jetzt = 0;
    const lader = strukturKetteLader({ jetzt: () => jetzt });
    for (const T of STÄNDE) {
      jetzt = Math.max(jetzt, T);
      const vorher = abrufe.length;
      const pane = await lader.kette(instrument, T, []);
      expect(bild(pane, T), new Date(T * 1000).toISOString()).toBe(bild(lauf.kette(T), T));
      // Die Sicht geht per postMessage aus dem Worker (strukturKette.worker.js): geklont muss sie dasselbe ergeben.
      expect(bild(structuredClone(pane), T)).toBe(bild(pane, T));
      if (T === STÄNDE[2]) expect(abrufe.length).toBe(vorher);
    }
  }, 120000);

  it('Pane-Sicht aus dem Worker = was das Pane vorher aus der Lauf-Kette las (asOf mitten in der Kerze, nach postMessage)', async () => {
    const lader = strukturKetteLader({ jetzt: () => ENDE });
    const analysen = Object.fromEntries(TFS.map(tf => [tf, { on: true, pivots: true }]));
    for (const T of STÄNDE.slice(0, 3)) {
      const asOf = T - 120, from = T - 3 * 86400, ch = lauf.kette(T);
      const candles = roh['5m'].filter(c => c.time >= from && c.time + 300 <= asOf);
      const pane = await lader.kette(instrument, T, []);
      const s = structuredClone(strukturPaneSicht(pane, { asOf, from }));
      const je = f => Object.fromEntries(TFS.map(tf => [tf, f(tf)]));
      expect(json(s.analyse), new Date(T * 1000).toISOString()).toBe(json(je(tf => strukturAnalyse(ch, { tf, asOf }))));
      expect(json([s.bos, s.internBos, s.internRanges, s.suche])).toBe(json([je(tf => strukturBos(ch, { tf, asOf })), je(tf => internBos(ch, { tf, asOf })),
        je(tf => internRanges(ch, { tf, asOf })), m5Suchrichtung(ch, { asOf })]));
      expect(json(s.rows)).toBe(json(buildPaneRows(ch, { asOf, from })));
      expect(json(analysePivots(s, { analysen, barSeconds: 300, asOf, candles }))).toBe(json(analysePivots(ch, { analysen, barSeconds: 300, asOf, candles })));
    }
  }, 120000);

  it('kein Blick nach vorn: Zeichnung im Replay = Kette nur aus den bis T geschlossenen Kerzen', async () => {
    const lader = strukturKetteLader({ jetzt: () => ENDE });
    for (const T of STÄNDE.slice(0, 3)) {
      const kurz = kettenVerlauf({ instrument, candles: replayDaten(roh, T), sessions: [], offset: s => berlinOffsetMinutes(s * 1000), internEbenen: TFS }).zu(T);
      expect(zeichnung(await lader.kette(instrument, T, []), T), new Date(T * 1000).toISOString()).toBe(zeichnung(kurz, T));
    }
  }, 120000);

  it('Sessions geändert (Sync aus der DB, Sessions-Modal): neu markiert wie der Lauf mit diesen Sessions', async () => {
    const SESSIONS = [{ label: 'Asia', danger: 'forbidden', fromMinutes: 0, toMinutes: 420, days: [1, 2, 3, 4, 5], ignoreLiquidity: false, highLowRelevant: true },
      { label: 'Spread Hour', danger: 'forbidden', fromMinutes: 1380, toMinutes: 0, days: [1, 2, 3, 4, 5], ignoreLiquidity: true, highLowRelevant: true }];
    const mit = tradeSetup3Suche({ symbol: instrument, candles: { ...roh, '1m': roh['5m'] }, sessions: SESSIONS });
    const lader = strukturKetteLader({ jetzt: () => ENDE }), T = STÄNDE[1];
    const ohne = await lader.kette(instrument, T, []);
    expect(await lader.kette(instrument, T, [])).toBe(ohne); // gleiche Sessions: kein Neuaufbau
    const neu = await lader.kette(instrument, T, SESSIONS);
    expect(neu).not.toBe(ohne);
    expect(bild(neu, T)).toBe(bild(mit.kette(T), T));
  }, 120000);

  it('Gegenprobe: ein gekapptes M5-Fenster (wie PANE_LOAD) ergibt eine andere Kette', () => {
    const T = STÄNDE[1];
    const gekappt = { ...roh, '5m': roh['5m'].filter(c => c.time + 300 <= T).slice(-300) };
    const kurz = kettenVerlauf({ instrument, candles: gekappt, sessions: [], offset: s => berlinOffsetMinutes(s * 1000), internEbenen: TFS }).zu(T);
    expect(bild(kurz, T)).not.toBe(bild(lauf.kette(T), T));
  });
});
