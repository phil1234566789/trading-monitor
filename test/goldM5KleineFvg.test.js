// Spec Gold M5, kleine FVG (Regel von Philip bestätigt: „Eine kleine FVG zählt nur, wenn die OB-Kerze einen Körper von mindestens einer Durchschnittskerze hat.
// Große FVGs zählen immer“). Die 30 Beispiele stehen in src/chartTechnik/orderBlockDetection.cases.js; hier Grenzen, Kausalität, gleiche Leser.
import { describe, expect, it } from 'vitest';
import { detectOrderBlocks, dobM5OrderBlocks, breakRetests, minFvgAnKerze, wilderAtrValues } from '../src/chartTechnik/index.ts';
import { computeM5LiquidityAndObZones } from '../supabase/functions/trading-monitor-mcp/tools/dataExport.ts';
import { load } from './dobFixtures.js';
import { detectOrderBlocks as backend } from '../supabase/functions/_shared/orderBlocks.ts';
import { obMinimum } from '../src/instrumentConfig.js';
import { detectSetupObs } from '../src/tradeSetup.js';
import { collectObsZones } from '../src/priceChartObZones.js';
import { counterZoneHits } from '../src/antiConfluenceCounterZones.js';
import { LIB_CASES } from '../src/libDocsCases.js';

const GOLD = obMinimum('XAUUSD', '5m');
const BEISPIELE = LIB_CASES.filter((c) => c.fn === 'minFvgAnKerze');
// 20 ruhige Kerzen mit Spanne 10 (ATR genau 10), danach OB-Kerze mit Körper `koerper` und eine Kerze mit Lücke `fvg` (Long).
const reihe = (fvg, koerper) => {
  const cs = Array.from({ length: 20 }, (_, i) => ({ time: i * 300, open: 100, high: 105, low: 95, close: 100 }));
  cs.push({ time: 6000, open: 100, high: 130, low: 99, close: 100 + koerper });
  cs.push({ time: 6300, open: 120, high: 130, low: 105 + fvg, close: 125 });
  return cs;
};
const gespiegelt = (cs) => cs.map((c) => ({ ...c, open: 300 - c.open, close: 300 - c.close, high: 300 - c.low, low: 300 - c.high }));
const anzahl = (cs) => detectOrderBlocks(cs, '5m', true, GOLD).filter((o) => o.startTime === 6000).length;

describe('Gold M5: kleine FVG braucht eine starke OB-Kerze', () => {
  it('30 Beispiele, 20 mit und 10 ohne OB', () => expect([BEISPIELE.length, BEISPIELE.filter((c) => c.expected.length).length]).toEqual([30, 20]));
  it('Vorlauf: ATR vor der OB-Kerze ist 10', () => expect(wilderAtrValues(reihe(1, 1))[19]).toBe(10));
  it.each([
    [0.5, 0, 1, 'genau 5 %: zählt ohne Körper'],
    [0.49, 9.99, 0, 'unter 5 %, Körper knapp zu klein'],
    [0.49, 10, 1, 'unter 5 %, Körper genau eine Durchschnittskerze'],
    [0.01, 10, 1, 'kleinste FVG, starke Kerze'],
    [0, 20, 0, 'ohne echte Lücke nie'],
  ])('FVG %f, Körper %f: %i OB (%s)', (fvg, koerper, n) => {
    expect(anzahl(reihe(fvg, koerper))).toBe(n);
    expect(anzahl(gespiegelt(reihe(fvg, koerper)))).toBe(n);
  });
  it('Körper zählt nur in OB-Richtung: starke Gegenkerze trägt keine kleine FVG', () => {
    const cs = reihe(0.3, 0);
    cs[20] = { time: 6000, open: 130, high: 131, low: 99, close: 100 };
    expect(anzahl(cs)).toBe(0);
  });
  it('ohne ATR (erste 14 Kerzen) zählt jede echte Lücke', () => {
    expect(detectOrderBlocks(reihe(0.01, 0).slice(-5), '5m', true, GOLD).filter((o) => o.startTime === 6000)).toHaveLength(1);
  });
  it('feste Schwellen bleiben feste Zahlen', () => {
    expect(minFvgAnKerze(0.00004, [])(0, 1)).toBe(0.00004);
    expect(minFvgAnKerze(null, [])(0, 1)).toBeNull();
    for (const s of ['GBPUSD', 'EURUSD']) expect(obMinimum(s, '5m')).toBeNull();
    for (const tf of ['15M', '1H', '4H']) expect(typeof obMinimum('XAUUSD', tf)).toBe('number');
  });
  it('kausal: Kerzen nach der FVG ändern das Urteil nicht', () => {
    for (const b of BEISPIELE) {
      const bis = b.candles.length - 11; // OB-Kerze und die Kerze danach; dahinter folgen 11 weitere
      expect([b.name, b.run(b.candles.slice(0, bis))]).toEqual([b.name, b.expected]);
    }
  });
  it('schrittweise: jeder frühere Stand kennt dieselben OBs wie die ganze Reihe bis dahin', () => {
    for (const b of BEISPIELE) {
      const starts = (cs) => detectOrderBlocks(cs, '5m', true, GOLD).map((o) => o.startTime), alle = starts(b.candles);
      for (let n = 100; n <= b.candles.length; n++) expect(starts(b.candles.slice(0, n))).toEqual(alle.filter((t) => t <= b.candles[n - 2].time));
    }
  });
  it('Break & Retest: jeder Gold-M5-Break läuft durch die FVG eines M5-OB', () => {
    let faelle = 0;
    for (const tag of ['2026-10-22', '2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-12']) {
      const m5 = load(tag).candles.m5, obs = detectOrderBlocks(m5, '5m', true, GOLD);
      for (const r of breakRetests(m5, { sec: 300, instrument: 'XAUUSD' })) {
        faelle++;
        const dir = r.richtung === 'long' ? 1 : -1;
        expect(obs.some((o) => o.dir === dir && o.startTime >= r.break.zeit && o.startTime < r.target.zeit), `${tag} ${r.break.zeit}`).toBe(true);
      }
    }
    expect(faelle).toBeGreaterThan(0);
  });
  it('Backend, Setup 1, DOB, MCP-Export und Chart sehen dieselben M5-OBs', () => {
    for (const b of BEISPIELE) {
      const soll = detectOrderBlocks(b.candles, '5m', true, GOLD), zeiten = soll.map((o) => o.startTime);
      expect(backend(b.candles, '5m', true, GOLD)).toEqual(soll);
      expect(detectSetupObs(b.candles, GOLD).map((o) => o.startTime)).toEqual(zeiten);
      const chart = collectObsZones({ showObsM5: true, dbObZones: [], symbol: 'XAUUSD', price: b.candles.at(-1).close, m5Candles: b.candles });
      expect(chart.map((z) => z.startTime)).toEqual(zeiten);
      expect(dobM5OrderBlocks(b.candles, 'XAUUSD').map((o) => o.startTime)).toEqual(zeiten);
      const { m5ObZonesAll } = computeM5LiquidityAndObZones({ instrument: 'XAUUSD', currentTimeSec: b.candles.at(-1).time + 300, m5CandlesForDetection: b.candles,
        htfLiquidityLevels: [], m5PersistedObZoneRows: [], sessionConfigs: [] });
      expect(m5ObZonesAll.map((o) => o.startTime)).toEqual(soll.filter((o) => !o.invalidated).map((o) => o.startTime));
    }
  });
  it('Gegenzonen: die FVG einer zu kleinen OB-Kerze zählt auch dort nicht, trotz ausgelassener Kerzen davor', () => {
    const treffer = (fvg, koerper) => {
      const cs = reihe(fvg, koerper).map((c, i) => (i === 3 ? { ...c, ignored: true } : c));
      return counterZoneHits(cs, { instrument: 'XAUUSD', entryTime: 6600, entryPrice: 125, targetPrice: 90, direction: 'short', atr: 100 }).filter((z) => z.tf === '5m' && z.kind === 'FVG' && z.start === 6000).length;
    };
    expect([treffer(0.3, 5), treffer(0.3, 12), treffer(2, 5), treffer(0.5, 5)]).toEqual([0, 1, 1, 1]);
  });
});
