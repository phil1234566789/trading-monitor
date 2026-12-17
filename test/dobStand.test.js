// dobStand(bis): die DOB-Ereignisse der M5-Analyse (erkanntBei ≤ bis), je DOB das Paar der letzten Sichtung bis bis. Daraus zeichnet der Chart
// (DOB-Indikator und M5 Analyse); die erste Sichtung allein kennt spätere Entries und Ausgang nicht. Kerzen: XAUUSD 14.12.2026 (DOB 14:33).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { kettenVerlauf } from '../src/chartTechnik/index.ts';
import { berlinOffsetMinutes } from '../src/berlinTime.js';

const htf = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-2026-12-14-lq.json', import.meta.url)));
const fix = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-2026-lq-dob-first.json', import.meta.url)));
const offset = sec => berlinOffsetMinutes(sec * 1000);
const candles = { ...fix.tage['2026-12-14'], '1h': htf['1h'], '4h': htf['4h'] };
const neu = () => kettenVerlauf({ instrument: 'XAUUSD', candles, sessions: fix.sessions, offset });
const B = hhmm => Date.parse(`2026-12-14T${hhmm}:00+01:00`) / 1000;
const key = p => `${p.id}:${p.firstRetest.candleTime}`;
const schluesse = candles['5m'].map(c => c.time + 300).filter(at => at <= candles['1m'].at(-1).time + 60);

// Erwartung aus dob(at): je Schlüssel erste Sichtung (erkanntBei) und letztes Paar bis bis.
function erwartet(bis) {
  const v = neu(), m = new Map();
  for (const at of schluesse) {
    if (at > bis) break;
    for (const p of v.dob(at).pairs) m.set(key(p), { erkanntBei: m.get(key(p))?.erkanntBei ?? at, pair: p });
  }
  return m;
}
const alsMap = liste => new Map(liste.map(e => [key(e.pair), e]));

describe('dobStand: DOB-Ereignisse mit letztem Stand bis bis', () => {
  it('je DOB erste Sichtung und Paar der letzten Sichtung ≤ bis', () => {
    const v = neu();
    for (const bis of [B('14:35'), B('17:00'), schluesse.at(-1)]) expect(alsMap(v.dobStand(bis))).toEqual(erwartet(bis));
  });

  it('Gold Short DOB 14:33 ist ab 14:35 drin, um 14:30 nicht', () => {
    const v = neu(), short = l => l.some(e => e.pair.direction === 'short' && e.pair.recognizedAt === B('14:33'));
    expect(short(v.dobStand(B('14:35')))).toBe(true);
    expect(short(neu().dobStand(B('14:30')))).toBe(false);
  });

  it('kausal: nichts erkannt nach bis, ein früherer Abruf nach einem späteren gleicht einem frischen Verlauf', () => {
    const v = neu();
    v.dobStand(schluesse.at(-1));
    const frueh = v.dobStand(B('14:35'));
    expect(frueh.every(e => e.erkanntBei <= B('14:35') && e.pair.recognizedAt <= B('14:35'))).toBe(true);
    expect(frueh).toEqual(neu().dobStand(B('14:35')));
  });

  it('fortgeschrieben (live, neue Kerzen, M1 hinkt nach) = frisch gerechnet', () => {
    // Alter Stand 14:37: M5 bis zur offenen 14:35-Kerze, M1 nur bis 14:33 (Feed-Verzug). Danach alle Kerzen.
    const T = B('14:37');
    const alt = kettenVerlauf({ instrument: 'XAUUSD', sessions: fix.sessions, offset,
      candles: { ...candles, '5m': candles['5m'].filter(c => c.time < T), '1m': candles['1m'].filter(c => c.time < B('14:33')) } });
    alt.dobStand(T);
    const weiter = kettenVerlauf({ instrument: 'XAUUSD', candles, sessions: fix.sessions, offset, dobVorher: alt.dobFortsetzung() });
    const bis = schluesse.at(-1);
    expect(weiter.dobStand(bis)).toEqual(neu().dobStand(bis));
    expect(weiter.dobEreignisse(bis)).toEqual(neu().dobEreignisse(bis));
  });

  it('dobEreignisse bleibt die erste Sichtung', () => {
    const v = neu(), bis = schluesse.at(-1);
    expect(v.dobEreignisse(bis).map(e => [key(e.pair), e.erkanntBei])).toEqual(v.dobStand(bis).map(e => [key(e.pair), e.erkanntBei]));
  });
});
