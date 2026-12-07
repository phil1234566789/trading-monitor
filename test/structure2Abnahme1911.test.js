// Philips Abnahme, nie still ändern: swing-zickzack EUR M5 19.11.2026, 08:00–13:25 Berlin (MEZ, +01:00), im Replay so abgenommen.
// Zitate: „das ist korrekt so, bitte für EUR 19.11. 08:00 bis 13:25 in Tests absichern. Das ist 100% korrekt“ (jeder BOS macht das
// Gegen-Extrem davor zum Protected: 09:10 → 09:40, 10:15 → 10:55) und „yes“ (ein CHoCH bricht nur das jüngste Protected, 09:40 gilt weiter).
// Kerzen aus der forex-candles-Edge-Function (cTrader), ab 12.11. Eine Kerze heißt nach ihrer Öffnung; bekannt ab ihrem Schluss (+5 min).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, phaseAt, strukturBos } from '../src/chartTechnik/index.ts';

const B = s => Date.parse(`2026-11-${s}+01:00`) / 1000;
const ch = analyzeChain(JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/eurusd-2026-11-24.json', import.meta.url))));
const M5 = ch.levels.M5;
const lage = t => phaseAt(M5, B(t), { asOf: B(t) + 300 });
const spanne = (von, bis) => { const r = []; for (let t = B(von); t <= B(bis); t += 300) r.push(phaseAt(M5, t, { asOf: t + 300 })); return r; };
const trendBos = strukturBos(ch, { tf: 'M5', asOf: B('19T13:25') + 300 }).filter(b => b.typ === 'high' && b.bis >= B('19T08:00'));

describe('Philips Abnahme EUR M5 19.11. 08:00–13:25 (swing-zickzack)', () => {
  it('Trendrichtung durchgehend aufwärts', () => {
    expect(new Set(spanne('19T08:00', '19T13:25').map(p => p.richtung))).toEqual(new Set(['up']));
  });

  it('Trend-BOS mit Nummer, Level und Bruchkerze: BOS-3 08:50, BOS-4 am Hoch 09:10 (10:00), BOS-5 am Hoch 10:15 (11:30)', () => {
    expect(trendBos).toEqual([
      expect.objectContaining({ nr: 3, zeit: B('18T15:45'), bis: B('19T08:50') }),
      expect.objectContaining({ nr: 4, zeit: B('19T09:10'), preis: 1.09887, bis: B('19T10:00') }),
      expect.objectContaining({ nr: 5, zeit: B('19T10:15'), preis: 1.1, bis: B('19T11:30') }),
    ]);
    const bekannt = M5.events.filter(e => e.typ === 'bos' && e.zeit >= B('19T08:00') && e.zeit <= B('19T13:25')).map(e => [e.zeit, e.knownAt]);
    expect(bekannt).toEqual([[B('19T08:50'), B('19T08:55')], [B('19T10:00'), B('19T10:05')], [B('19T11:30'), B('19T11:35')]]);
  });

  it('Protected: 08:40 nach BOS-3, 09:40 nach BOS-4 (ab 10:00), 10:55 nach BOS-5 (ab 11:30)', () => {
    for (const p of spanne('19T08:50', '19T09:55')) expect(p.protected.zeit).toBe(B('19T08:40'));
    for (const p of spanne('19T10:00', '19T11:25')) expect(p.protected).toMatchObject({ zeit: B('19T09:40'), preis: 1.09829 });
    for (const p of spanne('19T11:30', '19T13:25')) expect(p.protected).toMatchObject({ zeit: B('19T10:55'), preis: 1.0991 });
  });

  it('CHoCH 13:00 am Protected 10:55, bekannt 13:05, danach unbestätigt bis 13:25', () => {
    const chochs = M5.events.filter(e => e.typ === 'choch' && e.zeit >= B('19T08:00') && e.zeit <= B('19T13:25'));
    expect(chochs).toEqual([expect.objectContaining({ zeit: B('19T13:00'), knownAt: B('19T13:05'), preis: 1.0991, richtung: 'down' })]);
    expect(lage('19T12:55').phase).not.toBe('unbestaetigt');
    for (const p of spanne('19T13:00', '19T13:25')) expect(p.phase).toBe('unbestaetigt');
  });

  it('09:40 bleibt nach dem CHoCH stehen: kein Schluss unter 1,09829 bis 13:25', () => {
    expect(M5.candles.filter(c => c.time > B('19T09:40') && c.time <= B('19T13:25') && c.close < 1.09829)).toEqual([]);
  });

  // Philip zur Diagnose (Schenkel-BOS im Gegenschenkel, kein Trend-BOS): „okay das passt alles. akzeptiert“.
  it('Schenkel-BOS-1 ↓ am Tief 10:30 (Bruch 10:50) und am Tief 12:25 (Bruch 12:40), je Nummer 1 im Gegenschenkel', () => {
    const schenkel = strukturBos(ch, { tf: 'M5', asOf: B('19T13:25') + 300 }).filter(b => b.typ === 'low' && b.bis >= B('19T08:00'));
    expect(schenkel).toEqual([
      expect.objectContaining({ nr: 1, zeit: B('19T10:30'), preis: 1.09944, bis: B('19T10:50') }),
      expect.objectContaining({ nr: 1, zeit: B('19T12:25'), preis: 1.09966, bis: B('19T12:40') }),
    ]);
    expect(M5.schenkelBos.filter(e => e.zeit >= B('19T08:00') && e.zeit <= B('19T13:25')).map(e => [e.zeit, e.knownAt, e.von]))
      .toEqual([[B('19T10:50'), B('19T10:55'), B('19T10:15')], [B('19T12:40'), B('19T12:45'), B('19T11:45')]]);
  });
  // Offen: 08:00–08:45 Protected Low 04:45 (77412c37, Schenkel-Extrem) gegen Trendursprung 18.11. 13:45 (neue Regel).
  it.todo('Protected 08:00–08:45');
});
