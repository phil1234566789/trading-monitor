// Spezifikation HL/LH ab 0,382 (marktstruktur.md › Wo eine Korrektur beginnt und endet). Nie aufweichen. Zeiten Berlin (MEZ, +01:00).
// Philip: „ohne das 0,382 ist es auf keinen fall ein HL“, zur Geltung „Überall auf 1H/M5“. Zum Beleg Gold M5 16.11.:
// „sowas sollte den short 16.11. 13:30 sperren, weil wir noch keinen bruch der internen bullischen M5 Struktur haben
// (HL 16.11. 10:50 noch nicht gebrochen)“. Das Protected Low/High und der Rücklauf nach einem CHoCH sind noch nicht entschieden.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { BAR_SEC, analyzeChain, analyzeLevel, gueltigesHl, laufenderSchenkel, phaseAt } from '../src/chartTechnik/index.ts';
import { replayDaten } from './helpers/replay.js';

const B = s => Date.parse(`2026-11-${s}+01:00`) / 1000;
const fx = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-2026-11-17.json', import.meta.url)));
const spiegel = rows => rows.map(c => ({ ...c, open: 8000 - c.open, high: 8000 - c.low, low: 8000 - c.high, close: 8000 - c.close }));
const BARS = ['4h', '1h', '15m', '5m'];
const m5 = (asOf, gedreht) => { const k = replayDaten(fx, asOf);
  return analyzeChain({ instrument: 'XAUUSD', ...Object.fromEntries(BARS.map(b => [b, gedreht ? spiegel(k[b]) : k[b]])) }).levels.M5; };

describe.each([['Aufwärts-Korrektur (HL)', false], ['gespiegelt (LH)', true]])('Gold M5 16.11., %s', (_, gedreht) => {
  const trend = gedreht ? 'up' : 'down', preis = p => (gedreht ? expect.closeTo(8000 - p, 2) : p);
  const hl = t => gueltigesHl(m5(B(t), gedreht), { asOf: B(t) });

  it('die laufende Korrektur beginnt am Tief 06:55', () => {
    expect(laufenderSchenkel(m5(B('16T13:30'), gedreht), { asOf: B('16T13:30') })).toEqual({ d: gedreht ? -1 : 1, zeit: B('16T06:55'), preis: preis(3832.18) });
  });

  it('13:30: HL ist 10:50 (43 %), nicht 12:45 (15 %), und es ist nicht gebrochen', () => {
    expect(hl('16T13:30')).toMatchObject({ zeit: B('16T10:50'), preis: preis(3851.06), gebrochen: null });
  });

  it('15:20 (62 %) ist erst mit dem Schluss über dem Hoch davor ein HL, bis dahin gilt 10:50', () => {
    const { gueltigAb } = hl('16T16:30');
    expect(hl('16T16:30').zeit).toBe(B('16T15:20'));
    expect(gueltigAb).toBeGreaterThan(B('16T15:30'));
    expect(gueltigesHl(m5(gueltigAb, gedreht), { asOf: gueltigAb }).zeit).toBe(B('16T15:20'));
    expect(gueltigesHl(m5(gueltigAb - 300, gedreht), { asOf: gueltigAb - 300 }).zeit).toBe(B('16T10:50'));
  });

  it('der Bruch von 15:20 ist erst mit dem Schluss der Kerze 16:55 bekannt', () => {
    const anker = { d: gedreht ? -1 : 1, zeit: B('16T06:55'), preis: gedreht ? 8000 - 3832.18 : 3832.18 };
    const g = t => gueltigesHl(m5(B(t), gedreht), { asOf: B(t), anker });
    expect(g('16T16:55').gebrochen).toBeNull();
    expect(g('16T17:00')).toMatchObject({ zeit: B('16T15:20'), gebrochen: B('16T17:00') });
  });

  it('der Schluss 13:05 unter 12:45 beendet die Korrektur nicht, erst der Schluss 16:55 unter 15:20', () => {
    const p = (t, asOf) => phaseAt(m5(B(asOf), gedreht), B(t), { asOf: B(asOf) });
    for (const t of ['16T13:10', '16T13:30', '16T14:30']) expect(p(t, t)).toMatchObject({ phase: 'korrektur', richtung: trend });
    expect(p('16T16:50', '16T16:55').phase).not.toBe(trend);
    expect(p('16T16:55', '16T17:00')).toMatchObject({ phase: trend, richtung: trend });
  });
});

// Ein flaches Zwischentief, hinter dem die innere Struktur nicht gedreht hat, ist kein HL: Am Entry der geschützten Mustertrades steht keines.
it.each([['Gold Short 14.05. 16:24', '2026-05-14T16:24:00+02:00', '2026-05-14', '2026-05-14T15:40:00+02:00'], ['Gold Short 14.12. 15:50', '2026-12-14T15:50:00+01:00', null, '2026-12-14T11:35:00+01:00']])('%s: kein gültiges HL sperrt den Entry', (_, uhr, tag, start) => {
  const lade = n => JSON.parse(fs.readFileSync(new URL(`./fixtures/structure2/${n}.json`, import.meta.url)));
  const g = lade('xauusd-2026-12-14-lq'), asOf = Date.parse(uhr) / 1000, zeit = Date.parse(start) / 1000;
  const M = analyzeChain(replayDaten({ ...g, ...(tag ? { '5m': lade('xauusd-2026-lq-faelle-m5')[tag] } : {}) }, asOf), { stand: asOf }).levels.M5;
  const preis = M.candles.find(c => c.time === zeit).low;
  // Gegenprobe: Zwischentiefs gibt es dort, sie starten nur keinen internen Schenkel.
  expect(M.pivots.some(p => p.typ === 'low' && p.zeit > zeit && p.knownAt <= asOf)).toBe(true);
  expect(gueltigesHl(M, { asOf, anker: { d: 1, zeit, preis } })).toBeNull();
});

// Echter 1H-Fall: Korrektur ab dem Tief 18.09. 14:00. Das HL 18.09. 16:00 (77 %) hält, das spätere Tief 20.09. 21:00 startet keinen internen Schenkel.
describe.each([['aufwärts (HL)', false], ['gespiegelt (LH)', true]])('GBP 1H 21.09., Korrektur %s', (_, gedreht) => {
  const o = t => Date.parse(`2026-09-${t}:00+02:00`) / 1000, P = p => (gedreht ? +(2.7 - p).toFixed(6) : p);
  const roh = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/gbpusd-2026-10-19-lq-inducement.json', import.meta.url)))['1h'];
  const kerzen = roh.map(([time, open, high, low, close]) => ({ time, open: P(open), high: P(gedreht ? low : high), low: P(gedreht ? high : low), close: P(close) }));
  const L = asOf => analyzeLevel(kerzen.filter(k => k.time + 3600 <= asOf), { tf: '1H', konsolidierung: false, internerSchenkel: true });

  it('das HL ist 18.09. 16:00, gültig ab dem Schluss über dem Hoch davor um 19:00', () => {
    expect(gueltigesHl(L(o('21T16:00')), { asOf: o('21T16:00') })).toEqual({ zeit: o('18T16:00'), preis: P(1.33387), gueltigAb: o('18T19:00'), gebrochen: null });
  });

  it('der Schluss unter dem Tief 20.09. 21:00 beendet die Korrektur am 21.09. nicht', () => {
    for (const t of ['20T22:00', '21T10:00', '21T15:00']) expect(phaseAt(L(o(t) + 3600), o(t), { asOf: o(t) + 3600 })).toMatchObject({ phase: 'korrektur', richtung: gedreht ? 'up' : 'down' });
  });
});

// Zickzack aus Eckpunkten: je Schenkel 4 Kerzen, die Ecke ist die letzte davon und hat den längsten Docht (sonst kein Fraktal).
const zick = (ecken, sec) => ecken.slice(1).flatMap((e, n) => [0, 1, 2, 3].map(i => { const a = ecken[n], o = a + (e - a) * i / 4, c = a + (e - a) * (i + 1) / 4, w = i === 3 ? 0.2 : 0.1;
  return { time: (n * 4 + i) * sec, open: o, close: c, high: Math.max(o, c) + w, low: Math.min(o, c) - w }; }));

describe('Schwelle', () => {
  // Ebene aus Schlusskursen, jeder Kurs dazwischen startet einen internen Schenkel (Start 0, Hoch, Tief, …); der letzte Schluss überbietet das Hoch davor.
  const hl = (kurse, d = 1) => { const v = d > 0 ? kurse : kurse.map(k => 1000 - k);
    const L = { sec: 1, candles: v.map((k, i) => ({ time: i, open: k, high: k, low: k, close: k })),
      innen: { segments: v.slice(1, -1).map((preis, i) => ({ richtung: (i % 2 === 0) === d > 0 ? 'down' : 'up', knownAt: i + 2, start: { zeit: i + 1, preis } })) } };
    return gueltigesHl(L, { asOf: v.length, anker: { d, zeit: 0, preis: v[0] } })?.zeit ?? null; };

  it.each([1, -1])('genau 0,382 zählt, knapp darunter nicht (Richtung %s)', d => {
    expect(hl([0, 500, 309, 510], d)).toBe(2);
    expect(hl([0, 500, 309.1, 510], d)).toBeNull();
  });

  it.each([1, -1])('ohne Schluss hinter dem Hoch davor noch kein HL (Richtung %s)', d => expect(hl([0, 500, 250, 500], d)).toBeNull());

  it.each([1, -1])('gemessen am letzten Anstieg, nicht am ganzen: nach dem HL 150 ist 180 ein HL (40 %), ab dem Start 100 wären es 20 % (Richtung %s)', d => {
    expect(hl([100, 190, 150, 200, 180, 210], d)).toBe(4);
  });

  it.each([1, -1])('ist das letzte zu flach, gilt das jüngste davor weiter (Richtung %s)', d => expect(hl([100, 190, 150, 200, 190, 210], d)).toBe(2));

  it.each([1, -1])('ein Tief unter dem vorigen HL ist kein HL, auch nach einem neuen Hoch (Richtung %s)', d => expect(hl([100, 190, 150, 200, 140, 210], d)).toBe(2));

  it.each([1, -1])('ein jüngeres Tief ohne Schluss darüber verdrängt das bestätigte nicht (Richtung %s)', d => {
    // 205 schließt über 200, dem Hoch vor 150; das jüngere Tief 160 braucht 210.
    expect(hl([100, 200, 150, 210, 160, 205], d)).toBe(2);
  });

  it.each([1, -1])('ein Tief, das schon per Schluss gebrochen war, wird beim nächsten Hoch kein HL mehr (Richtung %s)', d => {
    // 160 bricht mit dem Schluss 140, bevor 210 über dem Hoch 200 schließt: HL bleibt 150 (hier Kerze 2).
    expect(hl([100, 190, 150, 200, 160, 195, 140, 210], d)).toBe(2);
  });

  it('ein interner Schenkel zählt erst, wenn er feststeht, auch wenn der Schluss über dem Hoch früher kam', () => {
    const L = { sec: 1, candles: [100, 190, 150, 200, 205, 206, 207].map((k, i) => ({ time: i, open: k, high: k, low: k, close: k })), innen: { segments: [{ richtung: 'up', knownAt: 6, start: { zeit: 2, preis: 150 } }] } };
    const h = asOf => gueltigesHl(L, { asOf, anker: { d: 1, zeit: 0, preis: 100 } });
    expect(h(5)).toBeNull();
    expect(h(6)).toEqual({ zeit: 2, preis: 150, gueltigAb: 6, gebrochen: null });
  });

  it('gueltigAb liegt nie vor dem Feststehen des internen Schenkels', () => {
    const L = m5(B('16T18:00'), false);
    for (let t = B('16T08:00'); t <= B('16T18:00'); t += 300) { const h = gueltigesHl(L, { asOf: t });
      if (h) expect(h.gueltigAb).toBeGreaterThanOrEqual(L.innen.segments.find(x => x.start?.zeit === h.zeit && x.start.preis === h.preis).knownAt); }
  });

  // Abwärtstrend bis 100, dann Korrektur. d = -1 spiegelt. Ergebnis: Kerze, mit deren Schluss sie ab dem Gegen-Pivot endet, sonst die Phase am Schluss.
  const ende = (korrektur, gegenPivot, tf, d = 1) => { const ecken = [400, 300, 340, 200, 240, 100, ...korrektur].map(p => (d > 0 ? p : 500 - p)), opts = tf === '4H' ? { protectedSchenkel: true } : {};
    const L = analyzeLevel(zick(ecken, BAR_SEC[tf]), { tf, konsolidierung: false, ...opts }), von = ((5 + korrektur.indexOf(gegenPivot) + 1) * 4 - 1) * BAR_SEC[tf];
    return L.segments.find(r => r.phase === (d > 0 ? 'down' : 'up') && r.von === von)?.knownAt / BAR_SEC[tf] || L.segments.at(-1).phase; };
  // 140 startet einen internen Schenkel (das Tief 150 davor ist gebrochen) und ist das HL; 205 ist zu flach. Der Kurs fällt unter 205, nicht unter 140.
  const mitHl = [170, 150, 190, 140, 215, 205, 225, 195, 197];
  it.each([['1H', 1], ['1H', -1], ['M5', 1], ['M5', -1]])('%s: mit HL 140 beendet der Schluss unter dem flachen Tief 205 die Korrektur nicht (Richtung %s)', (tf, d) => expect(ende(mitHl, 225, tf, d)).toBe('korrektur'));
  it.each([1, -1])('4H unverändert: dort beendet ihn schon der Schluss unter dem letzten Tief 205 (Richtung %s)', d => expect(ende(mitHl, 225, '4H', d)).toBe(51));
  // Eigener Fall ohne HL (Annahme Mainchat, Philip zeigen): flaches Tief 180, Hoch 220, Schluss unter 180.
  it.each(['1H', 'M5', '4H'])('%s: ohne HL endet die Korrektur mit dem Schluss unter ihrem letzten Tief 180, nicht schon am Gegen-Pivot', tf => expect(ende([200, 180, 220, 170, 175], 220, tf)).toBe(36));
});

// Der Startpunkt kommt aus der Wurzel der Kette, nicht aus der geladenen Kerzenmenge. Kerzen 2026 bis 19.10., Fenster ab dem ersten und ab dem zweiten Wert.
it.each([['14:00', true], ['14:50', false]])('GBP M5 19.10. %s: zwei verschieden lange Kerzenfenster geben denselben Schenkel und dasselbe HL bzw. LH', (uhr, mitHl) => {
  const roh = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/gbpusd-2026-10-19-lq-inducement.json', import.meta.url)));
  const g = Object.fromEntries(['4h', '1h', '5m'].map(b => [b, roh[b].map(([time, open, high, low, close]) => ({ time, open, high, low, close }))]));
  const asOf = Date.parse(`2026-10-19T${uhr}:00+02:00`) / 1000, k = replayDaten(g, asOf);
  const stand = tage => { const M = analyzeChain({ instrument: 'GBPUSD', ...k, '5m': k['5m'].filter(c => c.time >= asOf - tage * 86400) }, { stand: asOf }).levels.M5;
    const ab = laufenderSchenkel(M, { asOf }); return { ab, hl: gueltigesHl(M, { asOf }), auf: gueltigesHl(M, { asOf, anker: { d: 1, zeit: ab.zeit, preis: M.candles.find(c => c.time === ab.zeit).low } }) }; };
  const kurz = stand(6), lang = stand(60);
  expect(kurz.ab).not.toBeNull();
  expect(kurz).toEqual(lang);
  if (mitHl) expect(kurz.hl).not.toBeNull();
});

it('ohne Trend gibt es weder Startpunkt noch HL', () => {
  const L = analyzeLevel(zick([100, 101], 300), { tf: 'M5' });
  expect(laufenderSchenkel(L, { asOf: 1e9 })).toBeNull();
  expect(gueltigesHl(L, { asOf: 1e9 })).toBeNull();
});
