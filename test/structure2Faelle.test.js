// Spezifikationstests Struktur 2.0 an Philips echten Beispielen (Spec §6, Task-Abnahme 2).
// Kerzen aus fxcm_candles (test/fixtures/structure2/).
// Zeiten Berlin: Oktober MESZ (+02:00), November MEZ (+01:00). Eine Kerze heißt nach ihrer
// Öffnungszeit; asOf = Zeitpunkt, bis zu dem Kerzen abgeschlossen sein müssen. Nie aufweichen.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, phaseAt, structureContext, messFelder, internRanges } from '../src/chartTechnik/index.ts';

const fx = name => JSON.parse(fs.readFileSync(new URL(`./fixtures/structure2/${name}.json`, import.meta.url)));
const B = s => Date.parse(s) / 1000;
const END = Number.POSITIVE_INFINITY;
const chainOf = d => analyzeChain(d);
const phase = (ch, tf, t, asOf = END) => phaseAt(ch.levels[tf], t, { asOf }).phase;

describe('§6.1 XAU Short 16.10.2026, Entry 14:38 (Countertrend)', () => {
  const d = fx('xauusd-2026-10-16');
  const ch = chainOf(d);

  it('1H rückwirkend: ↓, ↑, ↑, Korrektur, dann CHoCH unbestätigt', () => {
    // Korrektur-Regel 01.12.: 14.10. 16:00 liegt im Rücklauf vom 1H-Extrem.
    expect(phase(ch, '1H', B('2026-10-14T16:00+02:00'))).toBe('korrektur');
    for (const t of ['2026-10-14T23:00+02:00', '2026-10-15T03:00+02:00']) expect(phase(ch, '1H', B(t))).toBe('up');
    // Ohne Konsolidierung auf 1H (Philip, 01.12.): Hoch 11:00 und Tief 14:00 im Toleranzband sind normale Struktur.
    for (const t of ['2026-10-15T09:00+02:00', '2026-10-15T13:00+02:00']) expect(phase(ch, '1H', B(t))).toBe('up');
    for (const t of ['2026-10-15T20:00+02:00', '2026-10-16T09:00+02:00']) expect(phase(ch, '1H', B(t))).toBe('up');
    expect(phase(ch, '1H', B('2026-10-16T13:00+02:00'))).toBe('korrektur');
    // H1 14:00 schließt bei 4.166,64 unter dem HL 08:00 (4.168,79, Protected Low) = CHoCH. Keine H1-Kerze
    // schließt danach über 4.192,21 (erst 19.10. 15:00 folgt der H1-BOS ↓) → bis Fixture-Ende unbestätigt.
    for (const t of ['2026-10-16T15:00+02:00', '2026-10-16T16:45+02:00']) expect(phase(ch, '1H', B(t))).toBe('unbestaetigt');
  });

  it('1H live: Live-Kante liest M5, Korrektur ab der Drehung 11:30', () => {
    expect(phase(ch, '1H', B('2026-10-16T11:05+02:00'), B('2026-10-16T11:10+02:00'))).toBe('up');
    const live = phaseAt(ch.levels['1H'], B('2026-10-16T11:40+02:00'), { asOf: B('2026-10-16T11:40+02:00') });
    expect(live.phase).toBe('korrektur');
    expect(live.richtung).toBe('up');
    expect(live.status).toBe('live');
    // Erster M5-Schluss über 4.192,21 ist die Kerze 16:20 (Schluss 4.194,82): M5 aufwärts bestätigt,
    // H1 bleibt nach eigenem CHoCH 14:00 unbestätigt (Drehung beendet nur eine Korrektur).
    const t = B('2026-10-16T16:25+02:00');
    expect(phase(ch, 'M5', t, t)).toBe('up');
    expect(phaseAt(ch.levels['1H'], t, { asOf: t })).toMatchObject({ phase: 'unbestaetigt', richtung: 'up' });
  });

  it('M5: Drehung bestätigt 11:30 (Schluss 4.180,79 unter dem Tief 10:35, 4.181,34), danach ↓', () => {
    const asOf = B('2026-10-16T14:38+02:00');
    expect(phase(ch, 'M5', B('2026-10-16T12:30+02:00'), asOf)).toBe('down');
    // Korrektur-Regel 01.12.: 14:00 und 09:30 liegen je im Rücklauf von einem M5-Extrem.
    expect(phase(ch, 'M5', B('2026-10-16T14:00+02:00'), asOf)).toBe('korrektur');
    expect(phase(ch, 'M5', B('2026-10-16T09:30+02:00'))).toBe('korrektur');
  });

  // Ziel: Der 1h-OB 04:00 (4.152,52–4.160,71) hat nur 2,50 USD FVG < obMinimum XAU 1H (2,53), es gibt ihn im
  // Chart also nicht. Erster unberührter Gegen-OB ist der M15-OB 04:15 darin (4.153,28–4.157,67), gemeldet.
  it('Kontext beim Entry 14:38: Countertrend, BOS Pflicht und da, Ziel nähere Kante bullischer M15-OB 04:15', () => {
    const ctx = structureContext(ch, { asOf: B('2026-10-16T14:38+02:00'), tradeRichtung: 'short' });
    expect(ctx.kette).toEqual(['4H', '1H', 'M5']);
    expect(ctx.klasse).toBe('countertrend');
    expect(ctx.bosPflicht).toBe(true);
    expect(ctx.bosDa).toBe(true);
    expect(ctx.bosZeit).toBe(B('2026-10-16T11:30+02:00'));
    expect(ctx.drehung.zeit).toBe(B('2026-10-16T11:30+02:00'));
    expect(ctx.zielTyp).toBe('htf_ob');
    expect(ctx.ziel.preis).toBeCloseTo(4157.67, 2);
    expect(ctx.ziel.zone).toMatchObject({ tf: 'M15', startTime: B('2026-10-16T04:15+02:00') });
    expect(ctx.ziel.zone.bottom).toBeCloseTo(4153.28, 2);
    expect(ctx.ziel.erreicht).toBe(false);
    // 0,382-Regel (Philip 01.12.): 4H bleibt im Oktober abwärts, der Anstieg 07.–12.10. ist Korrektur.
    expect(ctx.ebenen.find(e => e.tf === '4H').richtung).toBe('down');
  });

  it('Messfelder 14:38: Countertrend, mit 4H (↓), BOS da, Ziel OB', () => {
    expect(messFelder(ch, { asOf: B('2026-10-16T14:38+02:00'), tradeRichtung: 'short' })).toMatchObject({
      kette: '4H>1H>M5', klasse: 'countertrend', gross: 'mit', bosDa: true, drehung: true, zielTyp: 'htf_ob',
      // Korrektur-Regel 01.12.: M5 steht um 14:38 im Rücklauf vom Tief 14:00.
      phaseM5: 'korrektur',
    });
  });

  it('Ziel erreicht: erste M5-Kerze an der Kante 4.157,67 ist 15:20 (Tief 4.154,68), bekannt 15:25', () => {
    const ctx = structureContext(ch, { asOf: B('2026-10-16T15:25+02:00'), tradeRichtung: 'short' });
    expect(ctx.ziel.erreicht).toBe(true);
    expect(ctx.ziel.erreichtZeit).toBe(B('2026-10-16T15:20+02:00'));
    expect(ctx.ziel.erreichtKnownAt).toBe(B('2026-10-16T15:25+02:00'));
    // Kerze 15:15 (Tief 4.158,72) bleibt über der Kante; vor Schluss von 15:20 ist der Touch unbekannt.
    expect(structureContext(ch, { asOf: B('2026-10-16T15:24+02:00'), tradeRichtung: 'short' }).ziel.erreicht).toBe(false);
  });
});

// 4H-Erwartungen aus der 4H-Rechnung (Kette ohne D1, 01.12.); warten noch auf Philips Abnahme am Chart,
// danach bestätigt oder korrigiert.
describe('§6.2 XAU 4H 2026 (oberste Ebene, 1H als Kind-Ebene)', () => {
  const d = fx('xauusd-2026');
  const ch = analyzeChain({ instrument: 'XAUUSD', '4h': d['4h'], '1h': d['1h'] }, { chain: ['4H', '1H'] });
  const lv = ch.levels['4H'];
  const p = s => phaseAt(lv, B(s), { asOf: END }).phase;

  it('Phasen rückwirkend Februar–Juni', () => {
    // Korrektur-Regel 01.12.: Februar ist ein einziger Korrektur-Schenkel vom LL 02.02. bis zum HH 02.03.
    for (const s of ['2026-02-05T12:00+01:00', '2026-02-20T12:00+01:00']) expect(p(s)).toBe('korrektur');
    // Korrekturen starten nur am Range-Low (LL 02.02.): März bleibt durchgehend Abwärts bis zum CHoCH.
    for (const s of ['2026-03-03T12:00+01:00', '2026-03-04T08:00+01:00', '2026-03-06T12:00+01:00', '2026-03-10T12:00+01:00', '2026-03-16T12:00+01:00', '2026-03-20T12:00+01:00']) expect(p(s)).toBe('down');
    // Protected High 02.03. 07:00 hält (Philip 01.12.: 4H schützt den Ursprung des Bruchschenkels): der Anstieg ab dem
    // LL 23.03. ist Korrektur des Abwärtstrends bis zum LH 17.04.
    for (const s of ['2026-03-25T12:00+01:00', '2026-04-05T12:00+02:00', '2026-04-10T12:00+02:00', '2026-04-14T12:00+02:00']) expect(p(s)).toBe('korrektur');
    expect(p('2026-04-20T12:00+02:00')).toBe('down');
    // 4H liest nur die eigene Struktur: 1H aufwärts ab 04.05. macht hier keine Korrektur (Philip 01.12.).
    for (const s of ['2026-05-01T12:00+02:00', '2026-05-04T12:00+02:00', '2026-05-05T12:00+02:00']) expect(p(s)).toBe('down');
    for (const s of ['2026-05-15T12:00+02:00', '2026-06-05T12:00+02:00']) expect(p(s)).toBe('down');
    // Korrektur vom LL 10.06. 23:00 bis zum LH 17.06. 19:00; 20.06. ist ein Rücksetzer von einem höheren Tief, also Abwärts.
    expect(p('2026-06-15T12:00+02:00')).toBe('korrektur');
    expect(p('2026-06-20T12:00+02:00')).toBe('down');
  });

  it('es gibt keine Phase außerhalb der fünf erlaubten', () => {
    const erlaubt = new Set(['up', 'down', 'korrektur', 'konsolidierung', 'unbestaetigt']);
    for (const L of [lv, ch.levels['1H']]) for (const s of L.segments) expect(erlaubt.has(s.phase)).toBe(true);
  });
});

describe('§6.3 EUR Short 20.11.2026 am OB 10:50: Korrektur statt Trendwechsel', () => {
  const d = fx('eurusd-2026-11-20');
  const ch = chainOf(d);

  it('1H ↓ ab 19.11. 11:45, Korrektur 03:05–08:45, M5 darin ↑', () => {
    // 19.11. 23:00–20.11. 03:05 bestätigt M5 einen Mini-Aufwärtstrend → 1H dort schon Korrektur (gemeldet).
    for (const t of ['2026-11-19T20:00+01:00', '2026-11-19T22:00+01:00']) expect(phase(ch, '1H', B(t))).toBe('down');
    for (const t of ['2026-11-20T05:00+01:00', '2026-11-20T08:00+01:00']) expect(phase(ch, '1H', B(t))).toBe('korrektur');
    expect(phase(ch, 'M5', B('2026-11-20T06:00+01:00'), B('2026-11-20T08:50+01:00'))).toBe('up');
  });

  it('Kontext beim Entry 10:50: Trend-Trade, Drehung vor 10:50', () => {
    const asOf = B('2026-11-20T10:50+01:00');
    const ctx = structureContext(ch, { asOf, tradeRichtung: 'short' });
    expect(ctx.klasse).toBe('trend');
    expect(ctx.bosPflicht).toBe(false);
    expect(ctx.drehung).not.toBeNull();
    expect(ctx.drehung.zeit).toBeGreaterThan(B('2026-11-20T08:45+01:00'));
    expect(ctx.drehung.zeit).toBeLessThan(asOf);
    const h1 = ctx.ebenen.find(e => e.tf === '1H');
    expect(h1.richtung).toBe('down');
    expect(h1.phase).toBe('down');
    expect(ctx.ebenen.find(e => e.tf === 'M5').richtung).toBe('down');
  });
});

describe('§6.4 XAU Short 22.10.2026, Entries 05:03 und 10:52: Trend', () => {
  const d = fx('xauusd-2026-10-22');
  const ch = chainOf(d);

  for (const entry of ['2026-10-22T05:03+02:00', '2026-10-22T10:52+02:00']) {
    it(`Kontext ${entry.slice(11, 16)}: 1H abwärts → Trend`, () => {
      const ctx = structureContext(ch, { asOf: B(entry), tradeRichtung: 'short' });
      expect(ctx.klasse).toBe('trend');
      expect(ctx.bosPflicht).toBe(false);
      expect(ctx.ebenen.find(e => e.tf === '1H').richtung).toBe('down');
    });
  }

  // Philip zur neuen Protected-Regel (Protected nur durch BOS, ältere bleiben stehen): „okay das passt alles. akzeptiert, auch wenn es den spec-tests XAU und GBP widerspricht. specs umschreiben pls“.
  // Das ältere Protected liegt weiter weg: der Aufwärtswechsel 21.10. 12:40 / 12:45 entfällt, M5 bleibt abwärts (CHoCH ↑ erst 13:15,
  // ohne BOS). Kein CHoCH um 04:30; die Klasse bleibt Trend (H1 ↓).
  it('M5 05:03 abwärts, kein CHoCH um 04:30', () => {
    const asOf = B('2026-10-22T05:03+02:00');
    const ctx = structureContext(ch, { asOf, tradeRichtung: 'short' });
    expect(ctx.ebenen.find(e => e.tf === 'M5')).toMatchObject({ phase: 'down', richtung: 'down' });
    const chochs = ch.levels.M5.events.filter(e => e.typ === 'choch' && e.zeit >= B('2026-10-21T21:00+02:00') && e.knownAt <= asOf);
    expect(chochs).toEqual([]);
    expect(ctx.klasse).toBe('trend');
  });

  it('M5 10:52 abwärts', () => {
    const ctx = structureContext(ch, { asOf: B('2026-10-22T10:52+02:00'), tradeRichtung: 'short' });
    expect(ctx.ebenen.find(e => e.tf === 'M5').richtung).toBe('down');
  });

  it('Ziel 10:52: Cluster aus M5-Range-Low 07:45 (4.066,67), NY.low 14.10. (4.073,42), London.low 07.10. (4.066,33) → fernere Kante', () => {
    // Koordinator: nah beieinanderliegende Level sind ein Cluster (target-findung.md), kein eigenes TP1.
    const ctx = structureContext(ch, { asOf: B('2026-10-22T10:52+02:00'), tradeRichtung: 'short' });
    expect(ctx.ziel.preis).toBeCloseTo(4066.33, 2);
    // NY.low 4.073,42 ist um 07:45 schon gesweept, also keine Liquidität mehr im Cluster.
    const cluster = ctx.ziel.cluster.map(l => +l.preis.toFixed(2));
    for (const p of [4066.67, 4066.33]) expect(cluster).toContain(p);
  });

  it('Ziel 05:03: das 07:45-Tief existiert noch nicht, Ziel liegt unter dem Entry und ist as-of unberührt', () => {
    const ctx = structureContext(ch, { asOf: B('2026-10-22T05:03+02:00'), tradeRichtung: 'short' });
    expect(ctx.ziel.preis).toBeLessThan(4108.4);
    expect(ctx.ziel.erreicht).toBe(false);
    expect((ctx.ziel.cluster ?? []).some(l => l.zeit >= B('2026-10-22T07:45+02:00'))).toBe(false);
  });
});

describe('§6.4 GBP Short 19.11.2026, Entry 15:24: Trend, BOS nicht Pflicht', () => {
  const d = fx('gbpusd-2026-11-19');
  const ch = chainOf(d);

  it('Kontext 15:24: 1H ↓, M5 ↓ → Trend, BOS noch nicht da', () => {
    const ctx = structureContext(ch, { asOf: B('2026-11-19T15:24+01:00'), tradeRichtung: 'short' });
    expect(ctx.klasse).toBe('trend');
    expect(ctx.bosPflicht).toBe(false);
    expect(ctx.bosDa).toBe(false);
    // Protected High = LH 00:00 (1,31531); H1-Schluss 08:00 (1,3155) darüber = CHoCH → 1H live
    // „unbestätigt“, Richtung bleibt ↓ bis zum Folge-BOS (marktstruktur.md, CHoCH).
    const h1 = ctx.ebenen.find(e => e.tf === '1H');
    expect(h1.richtung).toBe('down');
    expect(h1.phase).toBe('unbestaetigt');
    // Quelle „nur BOS“ (Philip: „Nein, nur BOS“): der intern-zickzack ist ↓ ab dem Hoch 11:45 (BOS 12:15) und seit dem intern-BOS ↑ 15:00
    // (structure2InternBos.test.js) ↑ ab dem Tief 14:25.
    // Philip zur neuen Protected-Regel (Protected nur durch BOS, ältere bleiben stehen): „okay das passt alles. akzeptiert, auch wenn es den spec-tests XAU und GBP widerspricht. specs umschreiben pls“. Der swing-zickzack M5 ist um 15:24 aufwärts (BOS ↑ 11:00 nach dem CHoCH 10:25).
    const intern = internRanges(ch, { tf: 'M5', asOf: B('2026-11-19T15:24+01:00') });
    expect(intern.find(r => r.richtung === 'down' && r.start.zeit === B('2026-11-19T11:45+01:00'))).toBeDefined();
    expect(intern.at(-1)).toMatchObject({ richtung: 'up', start: { zeit: B('2026-11-19T14:25+01:00') } });
    expect(ctx.ebenen.find(e => e.tf === 'M5').richtung).toBe('up');
  });

  it('BOS 15:45: Schluss 1,31418 unter das HL 10:55 (1,31441), M5-CHoCH ↓', () => {
    const ctx = structureContext(ch, { asOf: B('2026-11-19T15:50+01:00'), tradeRichtung: 'short' });
    expect(ctx.bosDa).toBe(true);
    expect(ctx.bosZeit).toBe(B('2026-11-19T15:45+01:00'));
  });
});
