// Debugger der Abnahme GBP 4H: Philip, Stand „08.01. 11:00“: „die anzeige ist falsch, denn die Kerze ist schon durch den 4h-OB-retest durch.
// die OB ist tot“. Der Stand (asOf 11:00) kennt nur die Kerzen bis 07:00; gezeichnet wurde aber auch die bei asOf öffnende 11:00-Kerze,
// die den bullischen OB 05.01. 11:00 (1,34245–1,34431) bricht. Chart-Kerzen = geschlossene Kerzen, Beschriftung wie im Replay.
import { describe, it, expect } from 'vitest';
import { chartKerzen, ladeKerzen, replay } from './h4AbnahmeStand.js';

const B = s => Date.parse(`2026-01-08T${s}+01:00`) / 1000;
const kerzen = ladeKerzen()['4h'];

describe('Abnahme-Debugger GBP 4H 08.01.: kein Vorgriff in der Anzeige', () => {
  it('Stand asOf 11:00 zeigt die 07:00-Kerze (Retest) als letzte, nicht die Bruch-Kerze 11:00', () => {
    const k = chartKerzen(kerzen, B('11:00'));
    expect(k.at(-1).time).toBe(B('07:00'));
    expect(k.at(-1).low).toBeGreaterThan(1.34245);
    expect(kerzen.find(c => c.time === B('11:00')).low).toBeLessThan(1.34245);
  });

  it('der Stand heißt wie im Chart-Replay nach seiner letzten Kerze', () => {
    expect(replay(B('11:00'))).toBe('Replay 2026-01-08 07:00');
  });
});
