// Rechenweg des eingefrorenen Stands „H4 Analyse“ GBP 05.01.–09.02.2026, gemeinsam für den Regressionstest
// (structure2H4Abnahme.test.js) und das Erzeugen der Fixture (scripts/h4AbnahmeFixture.mjs). Kein Test, keine Regeln.
import fs from 'node:fs';
import { analyzeChain, h4Analyse } from '../src/structure2/structure2.js';
import { renderH4Analyse } from '../src/h4AnalyseRendering.js';
import { detectOrderBlocks } from '../src/orderBlockDetection.js';
import { obMinimum } from '../src/instrumentConfig.js';
import { htfObCandles, markIgnoredCandles } from '../src/sessionOccurrences.js';
import { berlinOffsetMinutes } from '../src/berlinTime.js';

const DIR = new URL('./fixtures/structure2/', import.meta.url);
export const KERZEN_DATEI = new URL('gbpusd-h4-abnahme-kerzen.json', DIR);
export const STAND_DATEI = new URL('gbpusd-h4-abnahme-stand.json', DIR);
const SEC = { '4h': 14400, '1h': 3600 };
export const VON = Date.parse('2026-01-05T23:00+01:00') / 1000, BIS = Date.parse('2026-02-10T00:00+01:00') / 1000;

// GBP-Sessions zum Zeitpunkt der Abnahme (Minuten Berlin): Asia, MMM, NY, WE, Spread Hour.
const SESSIONS = [[0, 420, [1, 2, 3, 4, 5]], [630, 780, [1, 2, 3, 4, 5]], [840, 1320, [1, 2, 3, 4, 5]], [1380, 4260, [5]], [1380, 0, [1, 2, 3, 4, 5], true]]
  .map(([fromMinutes, toMinutes, days, ignore = false]) => ({ fromMinutes, toMinutes, days, highLowRelevant: !ignore, ignoreLiquidity: ignore }));
const offset = sec => berlinOffsetMinutes(sec * 1000);

export const berlin = sec => new Date((sec + offset(sec) * 60) * 1000).toISOString().slice(0, 16).replace('T', ' ');

export const ladeKerzen = () => Object.fromEntries(Object.entries(JSON.parse(fs.readFileSync(KERZEN_DATEI)).bars)
  .map(([bar, rows]) => [bar, rows.map(([time, open, high, low, close]) => ({ time, open, high, low, close }))]));

// Jeder 4H-Schluss im abgenommenen Zeitraum.
export const zeitpunkte = kerzen => kerzen['4h'].map(c => c.time + SEC['4h']).filter(t => t >= VON && t < BIS);

// Session-Markierung wie im Chart (markHtfObCandles), damit die Zonen der Kette dieselben Kanten haben.
const markiert = rows => htfObCandles(markIgnoredCandles(rows, SESSIONS, offset), SESSIONS, offset);

export const kette = (kerzen, bis = Infinity) => analyzeChain({ instrument: 'GBPUSD',
  ...Object.fromEntries(Object.entries(kerzen).map(([bar, rows]) => [bar, markiert(rows.filter(c => c.time + SEC[bar] <= bis))])) }, { chain: ['4H', '1H'] });

// Das Ergebnis nennt die Quelle nicht: alle Objekte des Stands, deren Preis das Target/der POI trifft.
function quellen(t, a, chain, chartObs, asOf) {
  const out = [];
  const ob = (z, art) => { if (z.top === t.preis || z.bottom === t.preis) out.push([art, z.startTime, z.top === t.preis ? 'top' : 'bottom']); };
  chain.zones.filter(z => z.tf === '4H' && z.knownAt <= asOf).forEach(z => ob(z, '4H-OB'));
  chartObs.forEach(z => ob(z, 'Chart-OB'));
  if (a.protected.at(-1)?.preis === t.preis) out.push(['Protected', a.protected.at(-1).zeit]);
  if (a.ranges.at(-1)?.ende?.preis === t.preis) out.push(['Trend-Extrem', a.ranges.at(-1).ende.zeit]);
  for (const p of chain.levels['4H'].pivots) if (p.knownAt <= asOf && p.preis === t.preis) out.push(['Pivot', p.zeit, p.typ]);
  return out;
}

// h4Analyse zum Stand asOf mit den Chart-OBs (Star-/Session-Kante) wie im Chart.
export function analyse(chain, asOf) {
  const zu = chain.levels['4H'].candles.filter(c => c.time + SEC['4h'] <= asOf);
  const chartObs = detectOrderBlocks(markiert(zu), '4H', false, obMinimum('GBPUSD', '4H')); // nur für die Quellen-Angabe
  return { a: h4Analyse(chain, { asOf }), chartObs };
}

// Komplettes Ergebnis und alles Gezeichnete (Label, Preis bzw. Kanten, von, bis) zum Stand asOf. Felder der Targets, die es bei der
// Abnahme noch nicht gab (POI-OB, Gold, Wahrscheinlichkeit), prüft structure2H4Poi.test.js.
export function stand(chain, kerzen4h, asOf) {
  const { a, chartObs } = analyse(chain, asOf);
  const primitives = [];
  // Chart im Replay: die Kerze, die bei asOf öffnet, ist schon sichtbar.
  renderH4Analyse({ attachPrimitive: p => primitives.push(p), detachPrimitive() {} }, a, { primitives: [] }, kerzen4h.filter(c => c.time <= asOf), SEC['4h']);
  const zeichnung = primitives.map(p => (p._level ? [p._options.label, p._level.price, p._level.pivotTime, p._level.endTime]
    : [p._options.label, p._zone.bottom, p._zone.top, p._zone.startTime, p._zone.endTime]));
  const targets = a.targets.map(t => ({ art: t.art, seite: t.seite, preis: t.preis, quellen: quellen(t, a, chain, chartObs, asOf) }));
  return JSON.parse(JSON.stringify({ asOf, berlin: berlin(asOf), ...a, targets, zeichnung }));
}

// Abweichungen als „Zeit (Berlin) Feld: soll → ist“.
export function abweichungen(soll, ist, zeit, pfad = '') {
  if (soll !== null && ist !== null && typeof soll === 'object' && typeof ist === 'object') {
    return [...new Set([...Object.keys(soll), ...Object.keys(ist)])].flatMap(k => abweichungen(soll[k], ist[k], zeit, pfad ? `${pfad}.${k}` : k));
  }
  return soll === ist ? [] : [`${zeit} ${pfad}: ${JSON.stringify(soll)} → ${JSON.stringify(ist)}`];
}
