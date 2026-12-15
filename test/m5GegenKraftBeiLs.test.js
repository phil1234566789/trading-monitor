// Spezifikation M5 Analyse, XAUUSD 17.11.2026 (Zeiten Berlin, MEZ). Nie aufweichen. Philip zum Stand 13:10:
// „um 13:10 zeigen alle Trends down ein. NEVER EVER da Longen!! on top! M5 Analyse zeigt BÄRISCHEN M5-LS an. […]
// 13:10 IST: Long wird als wahrscheinlich angezeigt SOLL: neutral.“
// Die 13:10-Kerze testet den Long-POI (M5-OB 12:45) an; der bärische M5-LS (Hoch 10:45, Sweep 12:45) lebt noch. Philips „13:10“ war der
// Replay, der die 13:10-Kerze schon zeigte (vor dem Schnitt auf geschlossene Kerzen); dieselben Kerzen zeigt heute Replay 13:15.
// Kerzen und XAU-Sessions aus forex_candles/sessions, markiert wie im Chart (usePriceChartStructure2.load).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, strukturAnalyse, markIgnoredCandles, htfObCandles } from '../src/chartTechnik/index.ts';
import { berlinOffsetMinutes } from '../src/berlinTime.js';
import { replayDaten } from './helpers/replay.js';

const d = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-2026-11-17.json', import.meta.url)));
const B = s => Date.parse(`2026-11-17T${s}+01:00`) / 1000;
const S = d.sessions.map(r => ({ fromMinutes: r.from_minutes, toMinutes: r.to_minutes, days: r.days, highLowRelevant: r.high_low_relevant,
  ignoreLiquidity: r.ignore_liquidity ?? false }));
const off = s => berlinOffsetMinutes(s * 1000);
const stand = replay => {
  const asOf = B(replay), k = replayDaten(d, asOf);
  const chain = analyzeChain({ instrument: 'XAUUSD', '5m': markIgnoredCandles(k['5m'], S, off),
    ...Object.fromEntries(['4h', '1h', '15m'].map(bar => [bar, htfObCandles(markIgnoredCandles(k[bar], S, off), S, off)])) });
  return tf => strukturAnalyse(chain, { tf, asOf });
};
const wahrscheinlichkeit = a => Object.fromEntries(a.targets.filter(t => t.art === 'target').map(t => [t.seite, t.wahrscheinlichkeit]));

describe('M5 Analyse XAU 17.11.: Retest des Long-POI gegen alle Trends bei lebendem M5-LS', () => {
  // Schenkel-Wende 1H: Der Schluss 10.11. 17:00 unter den Start des internen Schenkels (06.11. 14:00) dreht 1H abwärts;
  // um 13:10 zeigen damit alle Trends abwärts, wie Philip den Stand liest.
  // Der Sweep 12:45 des Hochs 10:45 ist um 13:15 noch ohne Umkehr-OB (13:10, bekannt 13:20): kein LS, bevor die Reaktion IN ist.
  it('Replay 13:15: 4H, 1H und M5 abwärts, Long-POI (OB 12:45) angetestet, Sweep 12:45 noch ohne LS', () => {
    const a = stand('13:15');
    expect(['4H', '1H', 'M5'].map(tf => a(tf).trend)).toEqual(['down', 'down', 'down']);
    const m5 = a('M5');
    expect(m5.targets.find(t => t.art === 'poi' && t.seite === 'long')).toMatchObject({ gold: true, retestZeit: B('13:10'), ob: { startTime: B('12:45') } });
    expect(m5.ls.some(l => l.sweepZeit === B('12:45'))).toBe(false);
    expect(stand('13:20')('M5').ls.find(l => l.zeit === B('10:45'))).toMatchObject({ typ: 'high', sweepZeit: B('12:45'), reaktion: { status: 'in', umkehrOb: B('13:10') } });
  });

  // M5 zählt die LQ-Sweeps je Seite (h4Poi.js, zaehlen): ein LS ist Argument ab bestandener LS-Reaktion bis zum Schluss jenseits des
  // Sweep-Levels, ein OB bzw. OB-Retest allein nicht. Philip: „13:15: LS nicht erkannt, aber bullische OB. ich hab doch gesagt ein OB reicht
  // nicht mehr.“ Bis zur Umstellung der Kraft auf die LQ-Sweeps stand hier Gleichstand: gezählt wurde nur der jüngste Pivot-Sweep (10:45,
  // noch ohne Reaktions-OB). Jetzt zählen die älteren bärischen LQ-Sweeps mit, deren Level noch hält (jüngster: OB-Kante 16.11. 16:05,
  // Sweep 17.11. 06:30).
  it('Replay 13:15: Sweep 12:45 noch ohne LS, ältere bärische LQ-Sweeps leben, Short wahrscheinlich', () => {
    const m5 = stand('13:15')('M5');
    expect(m5.ls.find(l => l.zeit === B('16:05') - 86400)).toMatchObject({ typ: 'high', sweepZeit: B('06:30'), obKante: true });
    expect(wahrscheinlichkeit(m5)).toEqual({ short: 'wahrscheinlich', long: 'unwahrscheinlich' });
  });

  // Philip: „13:20: LS MIT bärischer M5 OB -> das ist stärker als ein einfacher bullischer M5 OB => short-target wahrscheinlicher“.
  it('Replay 13:20: Reaktions-OB 13:10 bekannt, Short wahrscheinlich', () => {
    expect(wahrscheinlichkeit(stand('13:20')('M5'))).toEqual({ short: 'wahrscheinlich', long: 'unwahrscheinlich' });
  });

  // Philip: „es gibt ein bärisches M5-LS vom 17.11. 10:45 […] daher ist short wahrscheinlicher“; der LS lebt bis zum Schluss über 3868,11
  // (Philip: „Ja, (a)“), auch nachdem das Short-Target 3859,11 vom Sweep um 13:30 erreicht ist.
  it('Replay 14:30 (Kerzen bis 14:25): LS 10:45 lebt, Short wahrscheinlich', () => {
    const m5 = stand('14:30')('M5');
    expect(m5.ls.find(l => l.zeit === B('10:45'))).toMatchObject({ typ: 'high' });
    expect(wahrscheinlichkeit(m5)).toEqual({ short: 'wahrscheinlich', long: 'unwahrscheinlich' });
  });
});
