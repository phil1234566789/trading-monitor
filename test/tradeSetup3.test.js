// Spezifikationstest Trade-Setup 3.0: der Mustertrade Gold-Short 12.11.2026, Entry 14:09 (3938,00), muss alle acht Bedingungen bestehen,
// Long gespiegelt gesucht. Nie aufweichen. Zeiten Berlin (MEZ, +01:00). Kerzen: XAUUSD aus forex_candles, 4H/1H ab 02.01., M5 ab 10.11.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, tradeSetup3, tradeSetup3ObBos, TRADE_SETUP_3_BEDINGUNGEN } from '../src/chartTechnik/index.ts';
import { tradeSetup3Trades, ts3HintererOb2 } from '../src/tradeSetup3Auswahl.js';
import { replayDaten } from './helpers/replay.js';

const f = n => JSON.parse(fs.readFileSync(new URL(`./fixtures/structure2/${n}.json`, import.meta.url)));
const d = { ...f('xauusd-2026-11-12-h1'), '5m': f('xauusd-2026-11-13-m5')['5m'] };
const B = s => Date.parse(`2026-11-${s}+01:00`) / 1000;
const kette = t => analyzeChain(replayDaten(d, B(t)), { internEbenen: ['4H', '1H', 'M5'] });
const stand = (t, direction, entryPrice) => tradeSetup3(kette(t), { asOf: B(t), direction, entryPrice });

describe('Trade-Setup 3.0: acht Bedingungen am Entry', () => {
  it('Mustertrade Gold-Short 12.11. 14:09: alle acht bestanden, Kraftquelle 1H-OB 09:00 (3954,74–3964,91)', () => {
    const r = stand('12T14:09', 'short', 3938);
    expect(Object.keys(r.ok).sort()).toEqual([...TRADE_SETUP_3_BEDINGUNGEN].sort());
    expect(r.ok).toEqual(Object.fromEntries(TRADE_SETUP_3_BEDINGUNGEN.map(k => [k, true])));
    expect(r.treffer).toBe(true);
    expect(r.quelle).toMatchObject({ startTime: B('12T09:00'), bottom: 3954.74, top: 3964.91 });
    // Targets des Journals: Downtrend.low 3924,37 und Protected 3917,39.
    expect(r).toMatchObject({ m5Bos: 1, h1Extrem: 3924.37, h1Protected: 3917.39 });
  });

  it('Gold-Short 12.11. 06:41 ist ebenfalls Treffer', () => {
    expect(stand('12T06:41', 'short', 3974.54).treffer).toBe(true);
  });

  it('derselbe Stand als Long: kein Treffer, Swing und intern laufen dagegen', () => {
    const r = stand('12T14:09', 'long', 3938);
    expect(r.treffer).toBe(false);
    expect(r.ok).toMatchObject({ m5Swing: false, m5Intern: false, m5Bos: false, h1Swing: false, h1Intern: false, m5AusH1Box: false });
  });

  it('Merkmal „OB löst einen internen M5-BOS aus“: OB 13:25 löst BOS-1 des Levels 12:50 aus, OB 05:30 BOS-4 am älteren Level 03:40', () => {
    expect(tradeSetup3ObBos(kette('12T14:09'), { zeit: B('12T13:25'), direction: 'short', asOf: B('12T14:09') })).toEqual({ nr: 1, levelZeit: B('12T12:50'), level: 3942.93 });
    expect(tradeSetup3ObBos(kette('12T06:41'), { zeit: B('12T05:25'), direction: 'short', asOf: B('12T06:41') })).toMatchObject({ nr: 3, levelZeit: B('12T05:10') });
    expect(tradeSetup3ObBos(kette('12T06:41'), { zeit: B('12T05:30'), direction: 'short', asOf: B('12T06:41') })).toEqual({ nr: 4, levelZeit: B('12T03:40'), level: 3973.87 });
  });
});

describe('Trade-Setup 3.0: welche Entries Trades sind', () => {
  const entry = (o = {}) => ({ direction: 'short', entryTime: 100, entryPrice: 10, stopPrice: 12, treffer: true, ob1: [{ andere: [] }], ...o });
  it('mehrere offene OB2 zum selben OB1: nur der hintere zählt, ein tragendes Paar genügt', () => {
    expect(ts3HintererOb2(entry({ ob1: [{ andere: [{ rear: true }] }] }))).toBe(false);
    expect(ts3HintererOb2(entry({ ob1: [{ andere: [{ rear: false }] }] }))).toBe(true);
    expect(ts3HintererOb2(entry({ ob1: [{ andere: [{ rear: true }] }, { andere: [] }] }))).toBe(true);
  });
  it('ein Entry = ein Trade (Short: der höhere SL bleibt), nur Treffer', () => {
    const a = entry(), b = entry({ stopPrice: 13 }), c = entry({ entryTime: 200, treffer: false });
    expect(tradeSetup3Trades([a, b, c])).toEqual([b]);
  });
});
