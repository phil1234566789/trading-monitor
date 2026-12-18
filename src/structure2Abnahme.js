// Rechenweg der eingefrorenen Stände „H4 Analyse“ GBP 05.01.–09.02.2026 ohne Dateizugriff: eine Quelle für Vitest
// (test/h4AbnahmeStand.js lädt die Fixture per fs) und den Debugger IST/SOLL der Lib-Doku (lädt sie per import). Keine Regeln.
import { analyzeChain, h4Analyse, swingRanges, trendExtrem, detectOrderBlocks, htfObCandles, markIgnoredCandles } from './chartTechnik/index.ts';
import { renderH4Analyse } from './h4AnalyseRendering.js';
import { obMinimum } from './instrumentConfig.js';
import { berlinOffsetMinutes } from './berlinTime.js';

export const SEC = { '4h': 14400, '1h': 3600 };
export const VON = Date.parse('2026-01-05T23:00+01:00') / 1000, BIS = Date.parse('2026-02-10T00:00+01:00') / 1000;

// GBP-Sessions zum Zeitpunkt der Abnahme (Minuten Berlin): Asia, MMM, NY, WE, Spread Hour.
const SESSIONS = [[0, 420, [1, 2, 3, 4, 5]], [630, 780, [1, 2, 3, 4, 5]], [840, 1320, [1, 2, 3, 4, 5]], [1380, 4260, [5]], [1380, 0, [1, 2, 3, 4, 5], true]]
  .map(([fromMinutes, toMinutes, days, ignore = false]) => ({ fromMinutes, toMinutes, days, highLowRelevant: !ignore, ignoreLiquidity: ignore }));
const offset = sec => berlinOffsetMinutes(sec * 1000);

export const berlin = sec => new Date((sec + offset(sec) * 60) * 1000).toISOString().slice(0, 16).replace('T', ' ');
// Stand asOf heißt wie im Chart-Replay nach der Öffnung seiner letzten geschlossenen Kerze (Feld berlin bleibt asOf, Fixture unverändert).
export const replayZeit = asOf => asOf - SEC['4h'];
export const replay = asOf => `Replay ${berlin(replayZeit(asOf))}`;

// Inhalt von gbpusd-h4-abnahme-kerzen.json → { '4h': [{ time, open, high, low, close }], '1h': [...] }.
export const kerzenAus = json => Object.fromEntries(Object.entries(json.bars)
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
  const extrem = trendExtrem(chain, { asOf });
  if (extrem?.preis === t.preis) out.push(['Trend-Extrem', extrem.zeit]);
  for (const p of chain.levels['4H'].pivots) if (p.knownAt <= asOf && p.preis === t.preis) out.push(['Pivot', p.zeit, p.typ]);
  return out;
}

// h4Analyse zum Stand asOf mit den Chart-OBs (Star-/Session-Kante) wie im Chart.
export function analyse(chain, asOf) {
  const zu = chain.levels['4H'].candles.filter(c => c.time + SEC['4h'] <= asOf);
  const chartObs = detectOrderBlocks(markiert(zu), '4H', false, obMinimum('GBPUSD', '4H')); // nur für die Quellen-Angabe
  return { a: h4Analyse(chain, { asOf }), chartObs };
}

// Chart im Replay: nur geschlossene Kerzen wie die Analyse. Die bei asOf öffnende Kerze zeigte sonst schon den Bruch, den der Stand
// noch nicht kennt (GBP 08.01.: Retest an der 07:00-Kerze, Bruch des OB erst mit der 11:00-Kerze).
export const chartKerzen = (kerzen4h, asOf) => kerzen4h.filter(c => c.time + SEC['4h'] <= asOf);

// Primitive eines Stands als Tupel: Level [Label, Preis, von, bis], Zone [Label, unten, oben, von, bis].
export const tupel = p => (p._level ? [p._options.label, p._level.price, p._level.pivotTime, p._level.endTime]
  : [p._options.label, p._zone.bottom, p._zone.top, p._zone.startTime, p._zone.endTime]);

// Komplettes Ergebnis und alles Gezeichnete zum Stand asOf; primitives (nicht serialisiert) zeichnet die Lib-Doku als SOLL.
// Felder der Targets, die es bei der Abnahme noch nicht gab (POI-OB, Gold, Wahrscheinlichkeit), prüft structure2H4Poi.test.js.
export function standMitZeichnung(chain, kerzen4h, asOf) {
  const { a, chartObs } = analyse(chain, asOf);
  const primitives = [];
  // Gezeichnet wird wie im Chart (usePriceChartStructure2.js) mit dem laufenden Trend-Extrem.
  renderH4Analyse({ attachPrimitive: p => primitives.push(p), detachPrimitive() {} }, { ...a, ranges: swingRanges(chain, { asOf }) }, { primitives: [] }, chartKerzen(kerzen4h, asOf), SEC['4h']);
  const targets = a.targets.map(t => ({ art: t.art, seite: t.seite, preis: t.preis, quellen: quellen(t, a, chain, chartObs, asOf) }));
  return { stand: JSON.parse(JSON.stringify({ asOf, berlin: berlin(asOf), ...a, targets, zeichnung: primitives.map(tupel) })), primitives };
}

export const stand = (chain, kerzen4h, asOf) => standMitZeichnung(chain, kerzen4h, asOf).stand;

// Abweichungen als „Zeit (Berlin) Feld: IST → SOLL“.
export function abweichungen(ist, soll, zeit, pfad = '') {
  if (ist !== null && soll !== null && typeof ist === 'object' && typeof soll === 'object') {
    return [...new Set([...Object.keys(ist), ...Object.keys(soll)])].flatMap(k => abweichungen(ist[k], soll[k], zeit, pfad ? `${pfad}.${k}` : k));
  }
  return ist === soll ? [] : [`${zeit} ${pfad}: ${JSON.stringify(ist)} → ${JSON.stringify(soll)}`];
}
