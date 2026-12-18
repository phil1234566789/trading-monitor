import { readFileSync } from 'node:fs';
import { describe, it, expect, test } from 'vitest';
import { detectDoubleOrderBlocks, dobGridInputAt, dobLiveWindowInput, DOB_LIVE_LOOKBACK_SEC, dobM5OrderBlocks, dobVerlauf, isMarketClose, untouchedOlderOrderBlocks } from '../src/chartTechnik/index.ts';

// OB1 aus einer früheren Session (dob-setup.md › Begriffe). Philip, 18.12.2026: „Nur unberührte“. Muster: GBPUSD Short 19.10.2026, Philip: „OB1 des
// DOBs ist für mich: OB1 FVG mit der M5 Candle 16.10. 17:45“.
const fx = JSON.parse(readFileSync(new URL('./fixtures/dob-older-ob1-gbpusd-20261019.json', import.meta.url)));
const rows = r => r.map(([time, open, high, low, close, ignored]) => ({ time, open, high, low, close, volume: 1, ...(ignored ? { ignored: true } : {}) }));
const m5 = rows(fx.m5), m1 = rows(fx.m1), instrument = 'GBPUSD';
const T = (tag, uhr) => Date.parse(`2026-10-${tag}T${uhr}:00+02:00`) / 1000;
const stand = at => dobLiveWindowInput({ instrument, evaluatedAt: at, m5Candles: m5.filter(c => c.time + 300 <= at), m1Candles: m1.filter(c => c.time + 60 <= at) });
const paare = (at, aeltere) => { const live = stand(at);
  return detectDoubleOrderBlocks({ ...live, olderOrderBlocks: aeltere(live.liveFrom), options: { engulfingRoute: true } }).pairs.filter(p => p.recognizedAt >= live.liveFrom); };
const unberuehrt = untouchedOlderOrderBlocks({ instrument, m5Candles: m5 });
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
    expect(schluesse(m1, instrument)).toEqual([T(16, '22:59')]);
  });
  it('Gold: jede Tagespause bleibt ein eigener Schluss', () => {
    const tag = d => [T(d, '22:58'), T(d, '22:59'), T(d + 1, '00:01'), T(d + 1, '00:02')].map(time => ({ time }));
    expect(schluesse([...tag(20), { time: T(21, '12:00') }, ...tag(21)], 'XAUUSD')).toEqual([T(20, '23:00'), T(21, '23:00')]);
    // Eine verirrte Minute um 23:02 öffnet den Markt nicht.
    expect(schluesse(['22:59', '23:02'].map(u => ({ time: T(20, u) })).concat({ time: T(21, '00:01') }), 'XAUUSD')).toEqual([T(20, '23:00'), T(20, '23:03')]);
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
