// Wächter (Philip 02.12.: „du gibst mir hier tote OBs zur analyse“): An keinem 4H-Schluss zeichnet die H4 Analyse einen OB, den die
// Chart-Erkennung (detectOrderBlocks mit Session-Markierung) zu diesem Zeitpunkt gebrochen hat oder nicht kennt.
// Blindstelle: detectOrderBlocks prüft in Fenstern mit Spread-Hour-Kerze (23 Uhr und die drei Kerzen danach) weder Bruch noch Touch; einen
// nur dort gebrochenen OB hält der Wächter für heil (EUR 30.10. 02:00).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, h4Analyse } from '../src/structure2/structure2.js';
import { detectOrderBlocks } from '../src/orderBlockDetection.js';
import { obMinimum } from '../src/instrumentConfig.js';
import { htfObCandles, markIgnoredCandles } from '../src/sessionOccurrences.js';
import { berlinOffsetMinutes } from '../src/berlinTime.js';
import { berlin, ladeKerzen } from './h4AbnahmeStand.js';

const offset = sec => berlinOffsetMinutes(sec * 1000);
// Asia, MMM, NY, WE, Spread Hour: für GBP, EUR und XAU gleich (Minuten Berlin).
const SESSIONS = [[0, 420, [1, 2, 3, 4, 5]], [630, 780, [1, 2, 3, 4, 5]], [840, 1320, [1, 2, 3, 4, 5]], [1380, 4260, [5]], [1380, 0, [1, 2, 3, 4, 5], true]]
  .map(([fromMinutes, toMinutes, days, ignore = false]) => ({ fromMinutes, toMinutes, days, highLowRelevant: !ignore, ignoreLiquidity: ignore }));
const markiert = rows => htfObCandles(markIgnoredCandles(rows, SESSIONS, offset), SESSIONS, offset);
const fx = name => JSON.parse(fs.readFileSync(new URL(`./fixtures/structure2/${name}.json`, import.meta.url)));
const SEC = { '4H': 14400, '1H': 3600 };

// Alle gezeichneten OBs eines Stands: [Art, Ebene, OB]. Ein Verteidigungs-Target nennt seinen OB nicht: alle 4H-Zonen der eigenen Seite,
// deren Vorderkante genau der Target-Preis ist (nicht, wenn dort Protected oder ein Pivot liegt).
function gezeichneteObs(chain, a) {
  const out = [];
  if (a.ob4H) out.push(['4H-Retest', '4H', a.ob4H]);
  if (a.ob1H) out.push(['1H-Retest', '1H', a.ob1H]);
  if (a.trendPoi) out.push(['Trend-POI', '4H', a.trendPoi.ob]);
  const d = a.trend === 'up' ? 1 : -1, wider = d > 0 ? 'short' : 'long';
  for (const t of a.targets) {
    if (t.art === 'poi') out.push(['POI-OB', '4H', t.ob]);
    else if (t.seite === wider && a.protected.at(-1)?.preis !== t.preis && !chain.levels['4H'].pivots.some(p => p.knownAt <= a.asOf && p.preis === t.preis)) {
      const z = chain.zones.filter(x => x.tf === '4H' && x.dir === d && x.knownAt <= a.asOf && (d > 0 ? x.top : x.bottom) === t.preis);
      if (z.length) out.push(['Verteidigung', '4H', z]);
    }
  }
  return out;
}

// Tot zum Stand asOf: gebrochen (endTime = Bruchkerze) und deren Schluss liegt nicht nach asOf.
function toteObs(instrument, bars) {
  const m = { '4H': markiert(bars['4h']), '1H': markiert(bars['1h']) };
  const chart = Object.fromEntries(Object.entries(m).map(([tf, rows]) => [tf, new Map(detectOrderBlocks(rows, tf, false, obMinimum(instrument, tf)).map(z => [`${z.dir}|${z.startTime}`, z]))]));
  const chain = analyzeChain({ instrument, '4h': m['4H'], '1h': m['1H'] }, { chain: ['4H', '1H'] }), L = chain.levels['4H'];
  const tot = (tf, z, asOf) => {
    const c = chart[tf].get(`${z.dir}|${z.startTime}`);
    return !c ? 'im Chart unbekannt' : c.invalidated && c.endTime + SEC[tf] <= asOf ? `gebrochen ${berlin(c.endTime)}` : null;
  };
  const verstoesse = [];
  for (const k of bars['4h']) {
    const asOf = k.time + 14400;
    if (asOf < L.start) continue;
    const a = h4Analyse(chain, { asOf });
    for (const [art, tf, z] of gezeichneteObs(chain, a)) {
      const liste = [z].flat().map(x => tot(tf, x, asOf));
      if (liste.every(Boolean)) verstoesse.push(`${berlin(asOf)} ${art} ${tf}-OB ${berlin([z].flat()[0].startTime)}: ${liste[0]}`);
    }
  }
  return verstoesse;
}

const FIXTURES = [
  ['GBPUSD', () => ladeKerzen()],
  ['XAUUSD', () => fx('xauusd-2026')],
  ['EURUSD', () => fx('eurusd-2026-11-20')],
];

describe('H4 Analyse zeichnet keine toten OBs', () => {
  for (const [instrument, bars] of FIXTURES) {
    it(`${instrument}: an jedem 4H-Schluss`, () => {
      const v = toteObs(instrument, bars());
      expect(v.slice(0, 20), `${v.length} Verstöße (Stand, Art, OB, Chart)`).toEqual([]);
    }, 300_000);
  }
});
