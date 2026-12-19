import { readFileSync } from 'node:fs';
import { describe, it, expect, test } from 'vitest';
import { createOrderBlockReactionContext, evaluateOrderBlockReaction, detectDoubleOrderBlocks, dobGridInputAt, dobLiveWindowInput, DOB_LIVE_LOOKBACK_SEC, dobM5OrderBlocks, dobPreviousSessionStart, dobVerlauf, isMarketClose, untouchedOlderOrderBlocks } from '../src/chartTechnik/index.ts';
import { dobSessionTime } from '../src/dobEntrySuggestion.js';
import { olderOrderBlocksFor } from '../src/doubleOrderBlockInput.js';

// OB1 aus einer früheren Session (dob-setup.md › Begriffe). Philip, 18.12.2026: „Nur unberührte“. Muster: GBPUSD Short 19.10.2026, Philip: „OB1 des
// DOBs ist für mich: OB1 FVG mit der M5 Candle 16.10. 17:45“.
const fx = JSON.parse(readFileSync(new URL('./fixtures/dob-older-ob1-gbpusd-20261019.json', import.meta.url)));
const rows = r => r.map(([time, open, high, low, close, ignored]) => ({ time, open, high, low, close, volume: 1, ...(ignored ? { ignored: true } : {}) }));
const m5 = rows(fx.m5), m1 = rows(fx.m1), instrument = 'GBPUSD';
const T = (tag, uhr) => Date.parse(`2026-10-${tag}T${uhr}:00+02:00`) / 1000;
const stand = at => dobLiveWindowInput({ instrument, evaluatedAt: at, m5Candles: m5.filter(c => c.time + 300 <= at), m1Candles: m1.filter(c => c.time + 60 <= at) });
const paare = (at, aeltere) => { const live = stand(at);
  return detectDoubleOrderBlocks({ ...live, olderOrderBlocks: aeltere(live.liveFrom), options: { engulfingRoute: true } }).pairs.filter(p => p.recognizedAt >= live.liveFrom); };
const unberuehrt = untouchedOlderOrderBlocks({ instrument, m5Candles: m5, m1Candles: m1 });
const at = T(19, '15:15');

describe('unberührter M5-OB einer früheren Session als OB1', () => {
  it('GBPUSD Short 19.10.2026: OB1 16.10. 17:45, OB2 14:10, OB1-Retest 13:21, Entry 15:14', () => {
    const p = paare(at, unberuehrt.zu).find(x => x.firstOrderBlock.startTime === T(16, '17:45') && x.secondOrderBlock.startTime === T(19, '14:10'));
    expect(p).toMatchObject({ direction: 'short', firstOrderBlock: { top: 1.33421, bottom: 1.33389 }, firstRetest: { candleTime: T(19, '13:21') } });
    expect(p.entries.d).toMatchObject({ status: 'ready', entryTime: T(19, '15:14'), entryPrice: 1.33273 });
    expect(p.entries.d.stopPrice).toBeCloseTo(1.33346, 5);
  });

  it('ein vor der Session berührter OB (16.10. 14:35, berührt 15:30) wird nicht OB1', () => {
    const start = T(16, '14:35'), zone = dobM5OrderBlocks(m5, instrument).find(z => z.startTime === start && z.dir === -1);
    expect(zone.touchedTime).toBe(T(16, '15:30'));
    const mitBeruehrtem = from => [{ ...zone, untouchedUntil: from }];
    // Gegenprobe: gälte er als unberührt, gäbe es Paare; nur die Regel hält ihn heraus.
    expect(paare(at, mitBeruehrtem).some(p => p.firstOrderBlock.startTime === start)).toBe(true);
    expect(paare(at, unberuehrt.zu).some(p => p.firstOrderBlock.startTime === start)).toBe(false);
  });

  it('ein älterer OB wird nie OB2; OB2 stammt aus der laufenden Session', () => {
    const from = stand(at).liveFrom, alt = paare(at, unberuehrt.zu).filter(p => p.firstOrderBlock.untouchedUntil != null);
    expect(alt.length).toBeGreaterThan(0);
    for (const p of alt) { expect(p.secondOrderBlock.untouchedUntil).toBeUndefined(); expect(p.secondOrderBlock.recognizedAt).toBeGreaterThanOrEqual(from); }
  });

  it('ohne ältere OBs (altes DOB-Setup, Watcher) kommt auch OB1 aus der laufenden Session', () => {
    const from = stand(at).liveFrom, ohne = paare(at, () => []);
    expect(ohne.length).toBeGreaterThan(0);
    for (const p of ohne) expect(p.firstOrderBlock.recognizedAt).toBeGreaterThanOrEqual(from);
  });

  it('fortgeschrieben (vorher) wie neu gebaut', () => {
    const bis = T(19, '14:00'), alt = dobVerlauf({ instrument, m5: m5.filter(c => c.time + 300 <= bis), m1: m1.filter(c => c.time + 60 <= bis) });
    alt.dobStand(bis);
    const key = v => v.dobStand(at).map(e => `${e.pair.id}:${e.erkanntBei}`);
    const neu = key(dobVerlauf({ instrument, m5, m1 }));
    expect(key(dobVerlauf({ instrument, m5, m1, vorher: alt }))).toEqual(neu);
    expect(neu.some(k => k.includes(`:${T(16, '17:45')}:${T(19, '14:10')}:`))).toBe(true);
  });
});

describe('mehrere Lücken im selben Schließfenster sind ein Marktschluss', () => {
  const schluesse = (r, name) => r.flatMap((c, i) => (i && r[i - 1].time + 60 < c.time && isMarketClose(r, i - 1, name, c.time) ? [r[i - 1].time + 60] : []));
  it('GBPUSD Wochenende 16.–19.10.2026 mit dünnem Sonntagabend: ein Schluss', () => {
    const luecken = m1.filter((c, i) => i && m1[i - 1].time + 60 < c.time);
    expect(luecken.length).toBeGreaterThan(1);
    expect(schluesse(m1.filter(c => c.time >= T(16, '00:00')), instrument)).toEqual([T(16, '22:59')]);
  });
  it('Gold: jede Tagespause bleibt ein eigener Schluss', () => {
    const tag = d => [T(d, '22:58'), T(d, '22:59'), T(d + 1, '00:01'), T(d + 1, '00:02')].map(time => ({ time }));
    expect(schluesse([...tag(20), { time: T(21, '12:00') }, ...tag(21)], 'XAUUSD')).toEqual([T(20, '23:00'), T(21, '23:00')]);
    // Eine verirrte Minute um 23:02 öffnet den Markt nicht.
    expect(schluesse(['22:59', '23:02'].map(u => ({ time: T(20, u) })).concat({ time: T(21, '00:01') }), 'XAUUSD')).toEqual([T(20, '23:00'), T(20, '23:03')]);
  });
});

describe('Gold: eine Lücke mit ganzer Tagespause ist ein Marktschluss', () => {
  const s = iso => Date.parse(iso) / 1000, schluss = (von, bis) => isMarketClose([{ time: s(von) - 60 }], 0, 'XAUUSD', s(bis));
  // Echte Lücken aus dem Archiv 2026, Zeiten in UTC.
  it.each([['Feed läuft um 18:04 an', '2026-03-05T22:00:00Z', '2026-03-05T23:04:00Z'], ['Feed läuft um 18:02 an', '2026-05-26T21:00:00Z', '2026-05-26T22:02:00Z'],
    ['Presidents Day, letzte Minute 16:55', '2026-02-16T21:56:00Z', '2026-02-16T23:01:00Z'], ['Karfreitag', '2026-04-02T21:00:00Z', '2026-04-03T14:36:00Z'],
    ['Independence Day ab Freitagmittag', '2026-07-03T17:06:00Z', '2026-07-05T22:01:00Z']])('%s', (_, von, bis) => expect(schluss(von, bis)).toBe(true));
  it.each([['Datenloch am Abend', '2026-06-25T01:24:00Z', '2026-06-25T02:41:00Z'], ['dünner Feiertag vor der Pause', '2026-05-25T18:51:00Z', '2026-05-25T20:15:00Z'],
    ['fehlende Minuten nach dem Anlauf', '2026-05-26T22:02:00Z', '2026-05-26T22:05:00Z']])('kein Schluss: %s', (_, von, bis) => expect(schluss(von, bis)).toBe(false));
});

// Philip, 19.12.2026, auf die Frage, ob ein unberührter M5-OB nur vom Vortag stammen darf oder beliebig alt sein kann: „M5 vortag“.
describe('nur die vorige Session', () => {
  const from = stand(at).liveFrom;
  it('montags ist das der Freitag: OB vom 16.10. zählt, unberührter OB vom Donnerstag nicht', () => {
    expect(dobPreviousSessionStart(m1, instrument, from)).toBe(T(15, '23:03'));
    const donnerstag = dobM5OrderBlocks(m5, instrument).find(z => z.startTime === T(15, '19:00') && z.dir === 1);
    expect(donnerstag.touchedTime ?? null).toBeNull();
    const starts = unberuehrt.zu(from).map(z => z.startTime);
    expect(starts).toContain(T(16, '17:45'));
    expect(starts).not.toContain(T(15, '19:00'));
    for (const z of unberuehrt.zu(from)) expect(z.recognizedAt).toBeGreaterThanOrEqual(T(15, '23:03'));
  });
  it('Gold: eine verirrte Minute in der Pause ist keine Session', () => {
    const rows = [];
    for (let t = T(19, '22:00'); t < T(21, '01:00'); t += 60)
      if (t < T(19, '23:00') || (t >= T(20, '00:01') && t < T(20, '23:00')) || t === T(20, '23:02') || t >= T(21, '00:01')) rows.push({ time: t });
    expect(dobPreviousSessionStart(rows, 'XAUUSD', T(21, '00:01'))).toBe(T(20, '00:01'));
  });
  it('reichen die M1 nicht bis zum Beginn der vorigen Session, gibt es keine älteren OBs', () => {
    const kurz = m1.filter(c => c.time >= T(16, '20:00'));
    expect(dobPreviousSessionStart(kurz, instrument, from)).toBeNull();
    expect(untouchedOlderOrderBlocks({ instrument, m5Candles: m5, m1Candles: kurz }).zu(from)).toEqual([]);
  });
});

// GBPUSD 20.–23.04.2026: am 22.04. um 23:00 fehlt keine Minute, die Session ab 21.04. 23:05 läuft bis zum 23.04. durch.
describe('Handelstag-Wechsel ohne fehlende Minute', () => {
  const nah = JSON.parse(readFileSync(new URL('./fixtures/dob-older-ob1-gbpusd-20260423.json', import.meta.url))), n5 = rows(nah.m5), n1 = rows(nah.m1);
  const A = (tag, uhr) => Date.parse(`2026-04-${tag}T${uhr}:00+02:00`) / 1000;
  const aeltere = untouchedOlderOrderBlocks({ instrument, m5Candles: n5, m1Candles: n1 });
  const alte = (bis, ohneGrenze) => { const live = dobLiveWindowInput({ instrument, evaluatedAt: bis, m5Candles: n5.filter(c => c.time + 300 <= bis), m1Candles: n1.filter(c => c.time + 60 <= bis) });
    expect(live.liveFrom).toBe(A(21, '23:05'));
    const liste = aeltere.zu(live.liveFrom).map(z => ohneGrenze ? { ...z, firstRetestBefore: undefined } : z);
    return detectDoubleOrderBlocks({ ...live, olderOrderBlocks: liste, options: { engulfingRoute: true } }).pairs.filter(p => p.firstOrderBlock.untouchedUntil != null).map(p => p.firstOrderBlock.startTime); };
  it('OB 21.04. 16:45 ist am 22.04. OB1 (Dienstag, Retest Mittwoch)', () => expect(alte(A(22, '08:30'))).toContain(A(21, '16:45')));
  it('OB 21.04. 22:05 ist am 23.04. nicht mehr vom Vortag und kein OB1; ohne die Grenze gäbe es das DOB mit Entry 07:38', () => {
    expect(alte(A(23, '07:40'), true)).toContain(A(21, '22:05'));
    expect(alte(A(23, '07:40'))).not.toContain(A(21, '22:05'));
  });
  it('lief die vorige Session durch, beginnt der Vortag trotzdem erst um 23:00', () => {
    const reihe = [];
    for (let t = A(21, '20:00'); t < A(24, '01:00'); t += 60) if (!(t >= A(21, '23:00') && t < A(21, '23:05')) && !(t >= A(23, '23:00') && t < A(23, '23:05'))) reihe.push({ time: t });
    expect(dobPreviousSessionStart(reihe, instrument, A(23, '23:05'))).toBe(A(22, '23:00'));
  });
  it('einzelne Minuten nach 23:00 vor der Lücke machen keinen eigenen Handelstag', () => {
    const reihe = [];
    for (let t = A(21, '20:00'); t < A(23, '01:00'); t += 60) if (!(t >= A(21, '23:00') && t < A(21, '23:05')) && !(t >= A(22, '23:03') && t < A(22, '23:06'))) reihe.push({ time: t });
    expect(dobPreviousSessionStart(reihe, instrument, A(22, '23:06'))).toBe(A(21, '23:05'));
  });
});

describe('Rand des Session-Beginns', () => {
  // Short-OB 19.10. 14:10, erkannt 14:20, erstmals berührt um 15:03 (M5-Kerze 15:00); from ist hier ein gedachter Session-Beginn.
  const hat = from => unberuehrt.zu(from).some(z => z.startTime === T(19, '14:10') && z.dir === -1);
  it('eine Berührung in derselben M5-Kerze vor dem Session-Beginn zählt zur früheren Session', () => {
    expect(hat(T(19, '15:04'))).toBe(false);
    expect(hat(T(19, '15:03'))).toBe(true);
  });
  it('ein genau zum Session-Beginn erkannter OB gehört zur laufenden Session', () => {
    expect(hat(T(19, '14:20'))).toBe(false);
    expect(hat(T(19, '14:21'))).toBe(true);
  });
});

// Freitagsschluss bis Montagabend sind fast vier Tage: ein kürzerer Rückblick kennt montags keinen Session-Beginn und damit keine älteren OBs.
test.each([['XAUUSD', '2026-08-21T20:45:00Z', '2026-08-23T22:01:00Z'], ['GBPUSD', '2026-08-21T20:55:00Z', '2026-08-23T21:05:00Z']])(
  '%s: der Rückblick der Läufe reicht am ganzen Montag bis zum Freitagsschluss', (symbol, schluss, beginn) => {
    const s = (iso) => Date.parse(iso) / 1000, m1 = [];
    for (let t = s('2026-08-21T12:00:00Z'); t < s('2026-08-24T20:45:00Z'); t += 60)
      if (t < s(schluss) || t >= s(beginn)) m1.push({ time: t, open: 1, high: 1, low: 1, close: 1 });
    for (const at of ['2026-08-24T01:00:00Z', '2026-08-24T09:40:00Z', '2026-08-24T20:40:00Z'].map(s))
      expect(dobLiveWindowInput(dobGridInputAt({ symbol, m5Marked: [], m1Marked: m1 }, at, DOB_LIVE_LOOKBACK_SEC)).liveFrom).toBe(s(beginn));
  });

describe('Montag, dessen Session erst am Sonntagabend beginnt', () => {
  // Ohne die verirrten Einzelminuten am Wochenende liegt liveFrom am Sonntag und der Vorlauf muss über das Wochenende bis in den Freitag reichen.
  const sonntag = T(18, '22:00'), ohneVerirrte = m1.filter(c => c.time < T(16, '22:59') || c.time >= sonntag);
  it('das Raster liefert 60 M1 und 12 M5 vor dem Session-Beginn', () => {
    const r = dobGridInputAt({ symbol: instrument, m5Marked: m5, m1Marked: ohneVerirrte }, at, 3600);
    expect(r.liveFrom).toBeGreaterThanOrEqual(sonntag);
    expect(r.m1Candles.filter(c => c.time < r.liveFrom)).toHaveLength(60);
    expect(r.m1Candles[59].time).toBe(T(16, '22:58'));
    expect(r.m5Candles.filter(c => c.time + 300 <= r.liveFrom)).toHaveLength(12);
  });
  it('das Musterpaar bleibt im Chart-Verlauf', () => {
    const ids = dobVerlauf({ instrument, m5, m1: ohneVerirrte }).dobStand(at).map(e => e.pair.id);
    expect(ids.some(id => id.endsWith(`:${T(16, '17:45')}:${T(19, '14:10')}`))).toBe(true);
  });
});

it('Gold ohne die Minute 16:59 New York: ein um 17:00 erkannter OB verfällt am Schluss', () => {
  const s = iso => Date.parse(iso) / 1000, kerzen = [];
  for (let t = s('2026-10-20T20:00:00Z'); t < s('2026-10-20T23:30:00Z'); t += 60)
    if (t < s('2026-10-20T20:59:00Z') || t >= s('2026-10-20T22:01:00Z')) kerzen.push({ time: t, open: 100, high: 100, low: 100, close: 100 });
  const bis = s('2026-10-20T23:30:00Z'), context = createOrderBlockReactionContext(kerzen, bis, 'XAUUSD');
  const ob = { dir: -1, top: 110, bottom: 109, startTime: s('2026-10-20T20:50:00Z'), recognizedAt: s('2026-10-20T21:00:00Z') };
  expect(evaluateOrderBlockReaction(context, ob).reason).toBe('marketClosed');
});

it.each([['18:01', '2026-05-26T22:01:00Z'], ['18:02', '2026-05-26T22:02:00Z'], ['18:04', '2026-05-26T22:04:00Z']])(
  'Gold: ein OB von vor der Pause verfällt am Schluss, auch wenn der Feed erst %s New York anläuft', (_, beginn) => {
    const s = iso => Date.parse(iso) / 1000, kerzen = [];
    for (let t = s('2026-05-26T20:00:00Z'); t < s('2026-05-26T23:30:00Z'); t += 60)
      if (t < s('2026-05-26T21:00:00Z') || t >= s(beginn)) kerzen.push({ time: t, open: 100, high: 100, low: 100, close: 100 });
    const context = createOrderBlockReactionContext(kerzen, s('2026-05-26T23:30:00Z'), 'XAUUSD');
    const ob = { dir: -1, top: 110, bottom: 109, startTime: s('2026-05-26T20:30:00Z'), recognizedAt: s('2026-05-26T20:40:00Z') };
    expect(evaluateOrderBlockReaction(context, ob)).toMatchObject({ state: 'false', reason: 'marketClosed' });
    // Der Trade-Ausgang läuft über den Schluss weiter; ein spät anlaufender Feed bleibt dort eine Lücke.
    expect(evaluateOrderBlockReaction(context, ob, { bridgeClosures: true }).reason).toBe(beginn.includes('22:01') ? 'noContact' : 'missingHistory');
  });

it('„Entry finden“ ohne Entry-Zeit: die erste M5-Kerze der Session gehört zur neuen Session', () => {
  const ob = { kind: 'ob', timeframe: '5M', sourceTime: T(21, '00:00') };
  expect(dobSessionTime({ confirmations: [ob] })).toBe(T(21, '00:05'));
  expect(dobSessionTime({ entryTime: T(21, '09:13'), confirmations: [ob] })).toBe(T(21, '09:13'));
});

it('„Entry finden“ rechnet bis Tagesende und kennt trotzdem die älteren OB1 der Session des Entrys', () => {
  // Nach dem Archivschnitt flach bis 24:00, damit der Stand hinter dem Marktschluss um 23:00 liegt.
  const letzte = m1.at(-1), flach = []; for (let t = letzte.time + 60; t < T(19, '22:59'); t += 60) flach.push({ ...letzte, time: t, open: letzte.close, high: letzte.close, low: letzte.close, ignored: undefined });
  const ende = T(19, '24:00'), input = { instrument, evaluatedAt: ende, m5Candles: m5, m1Candles: [...m1, ...flach] };
  const hat = sessionAt => olderOrderBlocksFor({ ...input, sessionAt }).some(z => z.startTime === T(16, '17:45'));
  expect(hat(undefined)).toBe(false);
  expect(hat(T(19, '15:14'))).toBe(true);
});
