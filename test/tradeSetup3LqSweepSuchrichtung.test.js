// Spezifikation Trade-Setup 3.0 „LQ-Sweep + DOB“: Ein Trade ist nur in einer erlaubten Suchrichtung gültig. Nie aufweichen.
// Philip zu „Grundsätzlich wird nur in Richtung des 1H-Trends gesucht. Gibt es ein Major Inducement gegen den 1H-Trend, ist auch die
// Gegenrichtung erlaubt“: „das brauchen wir schonmal safe für das neue setup "LQ-Sweep + DOB Setup"“. Zeiten Berlin (MESZ).
// Paar und Entry-OB = Werte der Suche mit Stand am Entry.
import { describe, it, expect } from 'vitest';
import { TRADE_SETUP_3_LQ_BEDINGUNGEN } from '../src/chartTechnik/index.ts';
import { lqSweepFall as setup } from './helpers/lqSweepFall.js';

const B = s => Date.parse(`2026-05-${s}+02:00`) / 1000;

describe('LQ-Sweep + DOB: Suchrichtung ist Bedingung', () => {
  it('steht in der Liste der Bedingungen', () => expect(TRADE_SETUP_3_LQ_BEDINGUNGEN).toContain('suchrichtung'));

  it('Gold-Long 08.05. 06:01: 1H abwärts ohne Major Inducement, Suchrichtung nur Short → kein Trade', () => {
    const r = setup('xau-2026-05-08', B('08T06:01'), 'long', 4720.75, { startTime: B('08T05:30'), istOb2: false },
      { ob1: { top: 4711.45, bottom: 4705.03 }, ob1RetestZeit: 1778207760, ob2StartTime: B('08T05:05'), ob2RecognizedAt: B('08T05:15'), recognizedAt: 1778210880 });
    expect(r.suchrichtung).toMatchObject({ trend1H: 'down', richtungen: ['short'], inducement: null });
    expect(r.ok.suchrichtung).toBe(false);
    expect(r.treffer).toBe(false);
  });

  // Philip am Pin dieses Trades, 19.12.2026: „sperrt den früheren Entry-OB, WENN es ein hinteres (oberen) weiteren entry-ob gibt UND eine FVG
  // zwischen beiden möglichen Entry-OBs gibt“. Der hintere ist der OB 15:00 (4700,40–4711,44).
  it('Gold-Short 12.05. 15:25: 1H aufwärts, 4H Major Inducement 22.04. 07:00 → Short erlaubt, gesperrt nur durch die offene FVG', () => {
    const r = setup('xau-2026-05-12', B('12T15:25'), 'short', 4690.77, { startTime: B('12T15:10'), istOb2: true },
      { ob1: { top: 4720.08, bottom: 4709.69 }, ob1RetestZeit: 1778589960, ob2StartTime: B('12T15:10'), ob2RecognizedAt: B('12T15:20'), recognizedAt: B('12T15:25') });
    expect(r.suchrichtung).toMatchObject({ trend1H: 'up', richtungen: ['long', 'short'], inducement: { tf: '4H', typ: 'high', zeit: Date.parse('2026-04-22T07:00+02:00') / 1000 } });
    expect(r.ok).toMatchObject({ suchrichtung: true, h1Swing: false });
    expect(TRADE_SETUP_3_LQ_BEDINGUNGEN.filter(b => !r.ok[b])).toEqual(['fvg']);
    expect(r.treffer).toBe(false);
  });
});
