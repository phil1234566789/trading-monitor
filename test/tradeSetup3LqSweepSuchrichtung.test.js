// Spezifikation Trade-Setup 3.0 „LQ-Sweep + DOB“: Ein Trade ist nur in einer erlaubten Suchrichtung gültig. Nie aufweichen.
// Philip zu „Grundsätzlich wird nur in Richtung des 1H-Trends gesucht. Gibt es ein Major Inducement gegen den 1H-Trend, ist auch die
// Gegenrichtung erlaubt“: „das brauchen wir schonmal safe für das neue setup "LQ-Sweep + DOB Setup"“. Zeiten Berlin (MESZ).
// Paar und Entry-OB = Werte der Suche mit Stand am Entry.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { analyzeChain, tradeSetup3LqSweep, TRADE_SETUP_3_LQ_BEDINGUNGEN, detectOrderBlocks, orderBlockRecognitionTimes } from '../src/chartTechnik/index.ts';
import { obMinimum } from '../src/instrumentConfig.js';
import { replayDaten } from './helpers/replay.js';

const B = s => Date.parse(`2026-05-${s}+02:00`) / 1000;
const setup = (datei, T, direction, entryPrice, entryOb, pair) => {
  const { asOf, instrument, ...roh } = JSON.parse(readFileSync(new URL(`./fixtures/top-down-wurzel/${datei}.json`, import.meta.url), 'utf8'));
  const bars = replayDaten(roh, T), erkannt = orderBlockRecognitionTimes(bars['5m'], '5m'), dir = direction === 'long' ? 1 : -1;
  const obs = detectOrderBlocks(bars['5m'], '5m', true, obMinimum('XAUUSD', '5m')).filter(o => o.dir === dir && erkannt.get(o.startTime) <= T)
    .map(o => ({ startTime: o.startTime, top: o.top, bottom: o.bottom, recognizedAt: erkannt.get(o.startTime) }));
  return tradeSetup3LqSweep(analyzeChain(bars, { internEbenen: ['4H', '1H', 'M5'], stand: T }), { asOf: T, direction, entryPrice, obs, entryOb, pair });
};

describe('LQ-Sweep + DOB: Suchrichtung ist Bedingung', () => {
  it('steht in der Liste der Bedingungen', () => expect(TRADE_SETUP_3_LQ_BEDINGUNGEN).toContain('suchrichtung'));

  it('Gold-Long 08.05. 06:01: 1H abwärts ohne Major Inducement, Suchrichtung nur Short → kein Trade', () => {
    const r = setup('xau-2026-05-08', B('08T06:01'), 'long', 4720.75, { startTime: B('08T05:30'), istOb2: false },
      { ob1: { top: 4711.45, bottom: 4705.03 }, ob1RetestZeit: 1778207760, ob2RecognizedAt: B('08T05:15'), recognizedAt: 1778210880 });
    expect(r.suchrichtung).toMatchObject({ trend1H: 'down', richtungen: ['short'], inducement: null });
    expect(r.ok.suchrichtung).toBe(false);
    expect(r.treffer).toBe(false);
  });

  it('Gold-Short 12.05. 15:25: 1H aufwärts, 4H Major Inducement 22.04. 07:00 → Short erlaubt, Trade', () => {
    const r = setup('xau-2026-05-12', B('12T15:25'), 'short', 4690.77, { startTime: B('12T15:10'), istOb2: true },
      { ob1: { top: 4720.08, bottom: 4709.69 }, ob1RetestZeit: 1778589960, ob2RecognizedAt: B('12T15:20'), recognizedAt: B('12T15:25') });
    expect(r.suchrichtung).toMatchObject({ trend1H: 'up', richtungen: ['long', 'short'], inducement: { tf: '4H', typ: 'high', zeit: Date.parse('2026-04-22T07:00+02:00') / 1000 } });
    expect(r.ok).toMatchObject({ suchrichtung: true, h1Swing: false });
    expect(r.treffer).toBe(true);
  });
});
