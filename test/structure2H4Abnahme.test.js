// Von Philip am 02.12.2026 abgenommener Stand „H4 Analyse“, GBP 4H, Replay 05.01. 23:00 bis einschließlich 09.02.2026:
// „von poi zu target, von poi zu target. es geht alles auf! die tests sollen bitte bitte absichern, dass wir diesen stand nicht verlieren.“
// Änderung nur mit seinem ausdrücklichen Ja. Fixture: scripts/h4AbnahmeFixture.mjs (Commit 1ce118c2), bewusst kein Vitest-Snapshot.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { abweichungen, kette, KERZEN_DATEI, ladeKerzen, stand, STAND_DATEI, zeitpunkte } from './h4AbnahmeStand.js';

const { staende } = JSON.parse(fs.readFileSync(STAND_DATEI));
const kerzen = ladeKerzen();
const pruefe = ketteZu => staende.flatMap(s => abweichungen(s, stand(ketteZu(s.asOf), kerzen['4h'], s.asOf), s.berlin));
const keine = liste => expect(liste.slice(0, 20), `${liste.length} Abweichungen vom abgenommenen Stand (Zeit Berlin, Feld, soll → ist)`).toEqual([]);

describe('H4 Analyse GBP 05.01.–09.02.2026: abgenommener Stand', () => {
  it('Fixture unverändert: 156 Stände, jeder 4H-Schluss, gleiche Kerzen', () => {
    expect(staende.map(s => s.asOf)).toEqual(zeitpunkte(kerzen));
    expect(staende.length).toBe(156);
    expect(createHash('sha256').update(fs.readFileSync(KERZEN_DATEI)).digest('hex')).toBe('e95496de74c7a55f167c1413e16f1e455d44ded90fc33a06845f44ba9f66b1bd');
    expect(createHash('sha256').update(fs.readFileSync(STAND_DATEI)).digest('hex')).toBe('33fec8cf266b759a092e3b1ff0192310ee878daca49604b1d2ebaa9a6f7e29d8');
  });

  // Wie im Replay: die Kette kennt nur bis dahin geschlossene Kerzen.
  it('jeder Stand wie abgenommen', () => keine(pruefe(asOf => kette(kerzen, asOf))), 120_000);

  it('kein Vorgriff: mit späteren Kerzen (bis 20.02.) in der Kette derselbe Stand', () => {
    const alle = kette(kerzen);
    keine(pruefe(() => alle));
  }, 120_000);
});
