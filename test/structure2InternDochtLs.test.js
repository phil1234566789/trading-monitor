// Spezifikationstest intern-zickzack: Ist die Docht-Drehung (Docht bricht den Ursprung des laufenden inneren Schenkels) ein LS, beginnt
// am Sweep-Extrem ein neuer innerer Schenkel in die alte Richtung, fest ab LS-Reaktion IN (dob-setup.md › Korrektur bestätigt). Nie
// aufweichen. Philip, Gold 1H 21./22.10.: „dass der schenkel hoch geht ist ok, aber dann muss ab 22:00 ein neuer schenkel nach unten
// gehen“; Zeitpunkt „also a“: „es entsteht ja dann eine 1H OB, daher LS Reaktion gültig“. Zeiten Berlin (MESZ, +02:00).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, internRanges } from '../src/chartTechnik/index.ts';
import { replayDaten } from './helpers/replay.js';

const d = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-2026-10-22.json', import.meta.url)));
const B = (tag, s) => Date.parse(`2026-10-${tag}T${s}+02:00`) / 1000;
const pkt = p => p && { zeit: p.zeit, preis: p.preis };
const stand = asOf => analyzeChain(replayDaten(d, asOf));
// Laufender interner 1H-Schenkel mit Stand asOf (h1Intern der Setups liest dieselben Segmente).
const laufend = asOf => internRanges(stand(asOf), { tf: '1H', asOf }).at(-1);

describe('Gold 1H 21./22.10.: Docht 22:00 über den Ursprung 14:00 ist ein LS', () => {
  const asOf = B(22, '05:23'), ch = stand(asOf);
  const neu = ch.levels['1H'].intern.segments.find(s => s.richtung === 'down' && s.start?.zeit === B(21, '22:00'));

  it('aufwärts 21:00 → 22:00 bleibt, danach abwärts ab dem Hoch 22:00', () => {
    const ranges = internRanges(ch, { tf: '1H', asOf }).filter(r => r.start.zeit >= B(21, '14:00'));
    expect(ranges.slice(0, 3).map(r => ({ richtung: r.richtung, start: pkt(r.start) }))).toEqual([
      { richtung: 'down', start: { zeit: B(21, '14:00'), preis: 4141.83 } },
      { richtung: 'up', start: { zeit: B(21, '21:00'), preis: 4104.85 } },
      { richtung: 'down', start: { zeit: B(21, '22:00'), preis: 4142.14 } },
    ]);
  });

  it('1H intern steht am 22.10. 05:23 abwärts, erkannt bis 05:00', () => {
    expect(laufend(asOf)).toMatchObject({ richtung: 'down', start: { zeit: B(21, '22:00'), preis: 4142.14 } });
    expect(neu.knownAt).toBeLessThanOrEqual(B(22, '05:00'));
  });

  it('vor der LS-Reaktion IN steht 1H intern noch aufwärts (kein Lookahead)', () => {
    const vorher = neu.knownAt - 3600;
    expect(laufend(vorher).richtung).toBe('up');
  });
});

describe('Gold 1H: knownAt des neuen Schenkels', () => {
  it('fest ab Erkennung des 1H-Umkehr-OB 22.10. 00:00, also 02:00', () => {
    const ch = stand(B(22, '05:23'));
    expect(ch.levels['1H'].intern.segments.find(s => s.richtung === 'down' && s.start?.zeit === B(21, '22:00')).knownAt).toBe(B(22, '02:00'));
  });
});

// Bestätigt ein interner BOS die Docht-Drehung vor dem IN, bleibt sie: Spec structure2JederBruch1711 („intern-zickzack: Richtungswechsel
// nur durch BOS“). EUR M5 13.11. (MEZ, +01:00): Docht 15:20 unter das Schenkel-Tief 1.10438, BOS-1 abwärts 15:25, LS-Reaktion IN erst 15:50.
describe('EUR M5 13.11.: BOS 15:25 vor dem IN beendet die LS-Prüfung der Docht-Drehung 15:20', () => {
  const e = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/eurusd-2026-11-17.json', import.meta.url)));
  const M = s => Date.parse(`2026-11-13T${s}+01:00`) / 1000, asOf = Date.parse('2026-11-17T01:40+01:00') / 1000;
  const ranges = internRanges(analyzeChain(e), { tf: 'M5', asOf });

  it('kein Aufwärtsschenkel ab dem Sweep-Extrem 15:20; der BOS 15:25 liegt im Abwärtsschenkel ab 14:30', () => {
    expect(ranges.some(r => r.richtung === 'up' && r.start.zeit === M('15:20'))).toBe(false);
    expect(ranges.findLast(r => r.start.zeit <= M('15:25'))).toMatchObject({ richtung: 'down', start: { zeit: M('14:30') } });
  });
});
