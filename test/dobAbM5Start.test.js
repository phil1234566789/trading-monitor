// Menüpunkt DOBs der M5 Analyse rechnet erst ab dem M5-Start (Beginn des neuesten 1H-Swing-Schenkels, marktstruktur.md „Wurzel der unteren
// Ebene“): dobStandImTrend zeigt genau die DOBs der vollen Rechnung mit erkanntBei >= Start, samt Paar der letzten Sichtung.
// Gold 14.12.2026 (Fixture ohne M5-Wurzel: geprüft über von), GBP 20.10.2026 (Start springt um 16:00 vom 16.10. auf den 14.10. zurück),
// EUR 16.12.2026 (Start 15.12. 07:05, ab 10:00 vor den M1).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { kettenVerlauf, strukturAnalyse } from '../src/chartTechnik/index.ts';
import { berlinOffsetMinutes } from '../src/berlinTime.js';


const json = (f) => JSON.parse(fs.readFileSync(new URL(`./fixtures/structure2/${f}`, import.meta.url)));
const kompakt = json('dob-ab-m5-start.json');
const reihen = (c) => Object.fromEntries(Object.entries(c).map(([b, r]) => [b, r.map(([time, open, high, low, close]) => ({ time, open, high, low, close }))]));
const gold = json('xauusd-2026-lq-dob-first.json'), goldHtf = json('xauusd-2026-12-14-lq.json');
const T = (s) => Date.parse(s) / 1000;
const DATEN = {
  XAUUSD: { candles: { ...gold.tage['2026-12-14'], '1h': goldHtf['1h'], '4h': goldHtf['4h'] }, sessions: gold.sessions, stand: T('2026-12-14T17:00+01:00'), von: T('2026-12-14T11:00+01:00') },
  GBPUSD: { candles: reihen(kompakt.GBPUSD.candles), sessions: kompakt.GBPUSD.sessions, stand: T('2026-10-20T15:55+02:00') },
  EURUSD: { candles: reihen(kompakt.EURUSD.candles), sessions: kompakt.EURUSD.sessions, stand: T('2026-12-16T09:55+01:00') },
};
const bau = (instrument, { bis = Infinity, m1Bis = bis, candles = DATEN[instrument].candles, dobVorher } = {}) => kettenVerlauf({
  instrument, sessions: DATEN[instrument].sessions, offset: (sec) => berlinOffsetMinutes(sec * 1000), dobVorher,
  candles: Object.fromEntries(Object.entries(candles).map(([b, r]) => [b, r.filter((c) => c.time < (b === '1m' ? m1Bis : bis))])) });
// Volle Rechnung ab der ersten M1 (von und Start unbeachtet), dann geschnitten: die Liste vor dieser Änderung.
const voll = {};
function soll(instrument, bis, ab) {
  const v = (voll[instrument] ??= bau(instrument));
  const alle = v.dobStand(bis);
  return alle.filter((e) => e.erkanntBei >= ab && imTrend(v, e));
}
const trend = new Map();
function imTrend(v, e) {
  const k = `${e.pair.id}|${e.erkanntBei}`;
  if (!trend.has(k)) trend.set(k, strukturTrendOf(v, e.erkanntBei));
  return trend.get(k) === (e.pair.direction === 'long' ? 'up' : 'down');
}
const strukturTrendOf = (v, at) => strukturAnalyse(v.zu(at), { tf: 'M5', asOf: at }).trend;
const start = (v, at) => v.zu(at).levels.M5.wurzel ?? -Infinity;

// Aufwand ohne Eingriff in die Lib: gerechnete Schlüsse = Schlüsse mit Sichtungen, die nicht als Objekt aus alt übernommen sind.
const sichtungen = (v) => [...v.dobFortsetzung().zustand().sichtungen.values()].flat();
const gerechnet = (v, alt) => { const a = new Set(alt ? sichtungen(alt) : []); return new Set(sichtungen(v).filter((x) => !a.has(x)).map((x) => x.at)).size; };
// Neu gelesene Trends: die übergebenen sind markiert, wer die Marke nicht trägt, wurde gelesen.
const markiert = (alt) => { const f = alt.dobFortsetzung(); return { ...f, trendBei: new Map([...f.trendBei.keys()].map((k) => [k, 'gemerkt'])) }; };
const neuGelesen = (v) => [...v.dobFortsetzung().trendBei.values()].filter((t) => t !== 'gemerkt').length;

describe('DOBs der M5 Analyse ab dem M5-Start', () => {
  for (const [sym, { stand, von }] of Object.entries(DATEN)) {
    it(`${sym}: gleich der vollen Rechnung, geschnitten auf erkanntBei >= Start`, () => {
      const v = bau(sym), ab = Math.max(start(v, stand), von ?? -Infinity);
      const ist = v.dobStandImTrend(stand, { von });
      expect(ist.length).toBeGreaterThan(0);
      expect(ist).toEqual(soll(sym, stand, ab));
      expect(ist.length).toBeLessThan(soll(sym, stand, -Infinity).length);
    }, 60000);
  }

  it('ein vor dem Start erkanntes, danach noch sichtbares DOB erscheint am Start nicht als neu', () => {
    for (const [sym, { stand }] of Object.entries(DATEN)) {
      // Beginn mitten in der Session, direkt nach einer Erkennung, die am nächsten Schluss noch zu sehen ist.
      const frueher = soll(sym, stand, -Infinity).filter((e) => bau(sym).dob(e.erkanntBei + 300).pairs.some((p) => p.id === e.pair.id)).at(-1);
      expect(frueher, sym).toBeTruthy();
      const von = frueher.erkanntBei + 300, ist = bau(sym).dobStandImTrend(stand, { von });
      expect(ist.some((e) => e.pair.id === frueher.pair.id && e.pair.firstRetest.candleTime === frueher.pair.firstRetest.candleTime), sym).toBe(false);
      expect(ist, sym).toEqual(soll(sym, stand, Math.max(von, start(voll[sym], stand))));
    }
  }, 120000);

  it('ohne Marktschluss im Vorlauf (Lücke mit Kerzen gefüllt): Beginn zwei Tage vor dem Start, Liste gleich', () => {
    const { candles, stand } = DATEN.EURUSD;
    const fuelle = (rows, sec) => rows.flatMap((c, i) => { const n = rows[i + 1]; const out = [c];
      for (let t = c.time + sec; n && t < n.time; t += sec) out.push({ time: t, open: c.close, high: c.close, low: c.close, close: c.close }); return out; });
    const ohneSchluss = { ...candles, '5m': fuelle(candles['5m'], 300), '1m': fuelle(candles['1m'], 60) };
    const neu = () => bau('EURUSD', { candles: ohneSchluss });
    const v = neu(), ab = start(v, stand);
    expect(v.dobStandImTrend(stand)).toEqual(neu().dobStand(stand).filter((e) => e.erkanntBei >= ab
      && strukturTrendOf(v, e.erkanntBei) === (e.pair.direction === 'long' ? 'up' : 'down')));
  }, 60000);

  it('GBP 20.10.: der Start springt live um 16:00 zurück, ältere DOBs kommen wieder; Replay vor und zurück bleibt richtig', () => {
    const vor = T('2026-10-20T15:55+02:00'), nach = T('2026-10-20T16:00+02:00'), v = bau('GBPUSD');
    expect(start(v, vor)).toBe(T('2026-10-16T16:30+02:00'));
    expect(start(v, nach)).toBe(T('2026-10-14T17:10+02:00'));
    const a = v.dobStandImTrend(vor), b = v.dobStandImTrend(nach);
    expect(a).toEqual(soll('GBPUSD', vor, T('2026-10-16T16:30+02:00')));
    expect(b).toEqual(soll('GBPUSD', nach, T('2026-10-14T17:10+02:00')));
    expect(b.length).toBeGreaterThan(a.length);
    expect(v.dobStandImTrend(vor)).toEqual(a);
    expect(v.dobStandImTrend(nach)).toEqual(b);
  }, 60000);

  it('erst ab Start gerechnet, dann voll gefragt (DOB-Indikator dazu): dobStand bleibt vollständig', () => {
    const { stand } = DATEN.GBPUSD, v = bau('GBPUSD');
    v.dobStandImTrend(stand);
    expect(v.dobStand(stand)).toEqual(bau('GBPUSD').dobStand(stand));
    expect(v.dobEreignisse(stand)).toEqual(bau('GBPUSD').dobEreignisse(stand));
  }, 60000);

  it('fortgesetzt (neue Kerze, M1 hinkt nach) = frisch gerechnet, auch die Trends; alte DOBs fragen keinen Trend neu', () => {
    // Eine Stunde vor dem Stand bleibt der Start stehen (Aufwand zählt); am Stand selbst springt er bei GBP und EUR mit der neuen Kerze zurück.
    for (const [sym, { stand: ende, von }] of Object.entries(DATEN)) for (const stand of [ende - 3600, ende]) {
      const alt = bau(sym, { bis: stand, m1Bis: stand - 120 });
      alt.dobStandImTrend(stand, { von });
      const bis = stand + 300, neu = bau(sym, { bis }), frisch = neu.dobStandImTrend(bis, { von });
      const v = bau(sym, { bis, dobVorher: alt.dobFortsetzung() });
      expect(start(v, bis) < start(alt, stand), sym).toBe(stand === ende && sym !== 'XAUUSD');
      expect(v.dobStandImTrend(bis, { von }), sym).toEqual(frisch);
      if (stand === ende) continue;
      expect(gerechnet(v, alt), sym).toBeLessThanOrEqual(2);
      expect(gerechnet(neu), sym).toBeGreaterThan(50);
      const m = bau(sym, { bis, dobVorher: markiert(alt) });
      m.dobStandImTrend(bis, { von });
      expect(neuGelesen(m), sym).toBeLessThanOrEqual(1);
    }
  }, 120000);

  it('1H-Kerze kommt verspätet (Gold 12.10.2026): ihr neuer Schenkel dreht den Trend zweier DOBs, fortgesetzt = frisch gerechnet', () => {
    // 1H-Schluss 11:00 startet den Schenkel ab 03:05, M5 ist damit short statt long; um 11:20 entstehen zwei Short-DOBs.
    const { sessions, candles } = kompakt.XAUUSD_spaet, c = reihen(candles), letzte = c['1h'].at(-1).time, opt = { von: letzte };
    const lauf = (h1, dobVorher) => kettenVerlauf({ instrument: 'XAUUSD', sessions, offset: (sec) => berlinOffsetMinutes(sec * 1000), candles: { ...c, '1h': h1 }, dobVorher });
    const bis = T('2026-10-12T11:40+02:00'), alt = lauf(c['1h'].filter((x) => x.time < letzte));
    expect(alt.dobStandImTrend(bis, opt)).toEqual([]);
    const frisch = lauf(c['1h']).dobStandImTrend(bis, opt);
    expect(frisch.map((e) => [e.erkanntBei, e.pair.direction])).toEqual(Array(2).fill([T('2026-10-12T11:20+02:00'), 'short']));
    expect(lauf(c['1h'], alt.dobFortsetzung()).dobStandImTrend(bis, opt)).toEqual(frisch);
  }, 60000);

  it('hinkende 1H-Kerze: Trends ab dem Schluss der ersten fehlenden werden beim Fortsetzen neu gelesen, frühere nicht', () => {
    const { stand, candles } = DATEN.GBPUSD, ende = stand - 55 * 60 - 24 * 3600 /* 1H-Schluss 15:00 am Vortag */, von = T('2026-10-16T00:00+02:00'), bis = stand - 3600;
    const alt = bau('GBPUSD', { bis, candles: { ...candles, '1h': candles['1h'].filter((c) => c.time + 3600 <= ende) } });
    alt.dobStandImTrend(bis, { von });
    const v = bau('GBPUSD', { bis, dobVorher: alt.dobFortsetzung() }), ist = v.dobStandImTrend(bis, { von });
    const m = bau('GBPUSD', { bis, dobVorher: markiert(alt) });
    m.dobStandImTrend(bis, { von });
    const schluesse = new Set(v.dobStand(bis).map((e) => e.erkanntBei).filter((at) => at >= v.dobAb(bis, von)));
    const danach = [...schluesse].filter((at) => at >= ende + 3600).length;
    expect(danach).toBeGreaterThan(0);
    expect(danach).toBeLessThan(schluesse.size);
    expect(neuGelesen(m)).toBe(danach);
    expect(ist).toEqual(bau('GBPUSD', { bis }).dobStandImTrend(bis, { von }));
  }, 60000);

  it('M1 beim ersten Laden leer: Fortsetzen beginnt trotzdem an der ersten M1, nicht an der ersten M5', () => {
    const { stand, candles } = DATEN.GBPUSD, alt = bau('GBPUSD', { candles: { ...candles, '1m': [] } });
    alt.dobStand(stand);
    const v = bau('GBPUSD', { dobVorher: alt.dobFortsetzung() });
    v.dobStand(candles['1m'][0].time - 3600);
    expect(v.dobFortsetzung().zustand().fertigBis).toBe(-Infinity); // vor der ersten M1 kein Schluss gerechnet
    expect(v.dobStand(stand)).toEqual(bau('GBPUSD').dobStand(stand));
  }, 60000);

  it('rechnet weniger: GBP ab Start deutlich weniger Schlüsse als voll', () => {
    const { stand } = DATEN.GBPUSD, abStart = bau('GBPUSD'), ganz = bau('GBPUSD');
    abStart.dobStandImTrend(stand);
    ganz.dobStand(stand);
    expect(gerechnet(abStart)).toBeLessThan(gerechnet(ganz) * 0.6);
  }, 60000);

  it('keine M5-Wurzel: der übergebene Ausschnitt gilt, ohne ihn alles', () => {
    const { stand, von, candles } = DATEN.XAUUSD, ohne1h = { ...candles, '1h': [], '4h': [] };
    const v = bau('XAUUSD', { candles: ohne1h });
    expect(v.zu(stand).levels.M5.wurzel).toBeUndefined();
    expect(v.dobAb(stand)).toBe(-Infinity);
    expect(v.dobAb(stand, von)).toBe(von);
    const alle = bau('XAUUSD', { candles: ohne1h }).dobStandImTrend(stand);
    expect(v.dobStandImTrend(stand, { von })).toEqual(alle.filter((e) => e.erkanntBei >= von));
  }, 60000);
});
