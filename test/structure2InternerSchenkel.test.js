// Spezifikation Schenkel-Wende 1H (marktstruktur.md › Interner Schenkel) an Philips Fall XAU 1H November 2026, Berlin (MEZ).
// BOS-1 über das Pivot 06.11. 20:00 → bullisch ab 09.11. 01:00; BOS-1 unter 10.11. 04:00 → Korrektur ab 10.11. 10:00;
// Schluss unter das interne Schenkel-Tief 06.11. 14:00 mit der Kerze 10.11. 17:00 (BOS-2) → Downtrend. Nie aufweichen.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, phaseAt } from '../src/chartTechnik/index.ts';

const d = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-2026-11-12-h1.json', import.meta.url)));
const B = s => Date.parse(`${s}+01:00`) / 1000;
const SEC = { '4h': 14400, '1h': 3600 };
// Nur geschlossene Kerzen bis asOf; ohne M5 hat 1H keine Kind-Ebene, phaseAt ist die eigene Phase.
const h1At = asOf => analyzeChain({ instrument: 'XAUUSD',
  ...Object.fromEntries(Object.entries(SEC).map(([bar, sec]) => [bar, d[bar].filter(c => c.time + sec <= asOf)])) }).levels['1H'];
const phase = asOf => phaseAt(h1At(asOf), asOf, { asOf });

describe('XAU 1H Schenkel-Wende November 2026', () => {
  it('09.11. 02:00: der CHoCH vom 06.11. ist gescheitert, wieder Aufwärts (Rücklauf-Pivot 06.11. 20:00, 4.078,52)', () => {
    expect(phase(B('2026-11-09T02:00'))).toMatchObject({ richtung: 'up' });
  });

  it('10.11. 11:00: Korrektur der Aufwärtsbewegung', () => {
    expect(phase(B('2026-11-10T11:00'))).toMatchObject({ phase: 'korrektur', richtung: 'up' });
  });

  it('Schluss der Kerze 10.11. 17:00 unter das Schenkel-Tief 06.11. 14:00 (4.028,18) dreht 1H auf Abwärts', () => {
    expect(phase(B('2026-11-10T17:59')).richtung).toBe('up');
    const L = h1At(B('2026-11-10T18:00'));
    expect(phaseAt(L, B('2026-11-10T18:00'), { asOf: B('2026-11-10T18:00') })).toMatchObject({ phase: 'down', richtung: 'down' });
    const wende = L.events.find(e => e.typ === 'bos' && e.schenkel && e.zeit === B('2026-11-10T17:00'));
    expect(wende).toMatchObject({ richtung: 'down', preis: 4022.12, level: { zeit: B('2026-11-06T14:00'), preis: 4028.18 } });
    // Rückwirkend ab dem alten Extrem (Kurs-Extrem seit Trendbeginn): Hoch 09.11. 21:00 (4.148,51).
    expect(wende.von).toBe(B('2026-11-09T21:00'));
  });

  it('Replay 12.11. 14:15: 1H im Abwärtstrend', () => {
    expect(phase(B('2026-11-12T14:15')).richtung).toBe('down');
  });

  // Ein Schluss über zwei Level ist BOS-1 und BOS-2 zugleich (Philips Entscheidung, ZWEI_BOS_JE_LEVEL): 04.11. 06:00 schließt
  // über das interne Hoch 04.11. 02:00 (3.964,75) und über den Schenkel-Start 03.11. 14:00 (3.971,23).
  it('04.11. 06:00: eine Kerze über zwei Level ist BOS-1 und BOS-2, 1H dreht auf Aufwärts ab dem Tief 30.10. 20:00', () => {
    const L = h1At(B('2026-11-04T07:00'));
    const wende = L.events.find(e => e.typ === 'bos' && e.schenkel && e.zeit === B('2026-11-04T06:00'));
    expect(wende).toMatchObject({ richtung: 'up', level: { zeit: B('2026-11-03T14:00'), preis: 3971.23 }, von: B('2026-10-30T20:00') });
    expect(phaseAt(L, B('2026-11-04T07:00'), { asOf: B('2026-11-04T07:00') }).richtung).toBe('up');
  });

  it('der Bruch eines internen Pivots im Schenkel ist nur Korrektur, keine Wende (10.11. 10:00 unter 10.11. 04:00)', () => {
    const L = h1At(B('2026-11-10T11:00'));
    expect(L.events.some(e => e.typ === 'bos' && e.schenkel && e.zeit === B('2026-11-10T10:00'))).toBe(false);
  });
});

// Philip: Für die Wende braucht es zwei interne BOS ohne gegnerischen BOS dazwischen. EUR 1H 20.11.: Der Schluss 14:00 (1,09938)
// über den Schenkel-Start 08:00 (1,09896) ist nur BOS-1, weil der bärische Intern-BOS 11:00 (unter das HL 03:00) dazwischen liegt.
describe('EUR 1H 20.11.2026: Bruch des Schenkel-Starts ohne BOS-1 davor', () => {
  const e = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/eurusd-2026-11-20.json', import.meta.url)));
  const L = analyzeChain(e).levels['1H'];

  it('20.11. 14:00 dreht 1H nicht, es bleibt beim Abwärtstrend seit 04.11. 14:00', () => {
    expect(L.events.some(x => x.typ === 'bos' && x.schenkel && x.zeit === B('2026-11-20T14:00'))).toBe(false);
    const ende = B('2026-11-20T15:00');
    expect(phaseAt(L, ende, { asOf: ende })).toMatchObject({ richtung: 'down', trendVon: B('2026-11-04T14:00') });
  });
});
