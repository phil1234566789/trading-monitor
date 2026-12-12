// Fälle Engulfing und Reaktion vom Level. Format: test/chartTechnikCases.test.js. Spezifikation: test/levelReaction.test.js.
import { candleBodyBeatsCounterWick, isEngulfing, hasReactionFromLevel } from './index.ts';
import { GBPUSD_H1_2026_12_11 } from './caseCandles/gbpusdH1_2026_12_11.js';
import { EURUSD_M5_2026_11_27 } from './caseCandles/eurusdM5_2026_11_27.js';
import { BEISPIELE, ENGULFING_JA, ENGULFING_NEIN, REAKTION_JA, REAKTION_NEIN } from './caseCandles/levelReactionExamples.js';

const berlin = (hhmm) => Date.parse(`2026-12-11T${hhmm}:00+01:00`) / 1000;
const ZEITEN = ['10:00', '11:00', '12:00', '13:00', '14:00'];
const at = (c, hhmm) => c.findIndex((k) => k.time === berlin(hhmm));
const source = { asset: 'GBPUSD', tf: '1H' };

// Beispiele M5 (caseCandles/levelReactionExamples.js): je Funktion 20 positive + 10 negative Fälle aus LS, OB und B&R, nach Art sortiert.
// Fallnamen sind Schlüssel für Philips Kommentare; art 'pivot' trägt deshalb kein Art-Präfix.
const um = (t) => new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(t * 1000);
const px = (b, p) => p.toFixed(b.s === 'XAUUSD' ? 2 : 5);
const richtung = (b) => (b.dir === 'bear' ? 'bärisch' : 'bullisch');
const ORT = {
  pivot: (b) => `Level ${px(b, b.level.preis)} (${um(b.level.zeit)})`,
  LS: (b) => `${b.level.typ === 'high' ? 'Hoch' : 'Tief'} ${px(b, b.level.preis)} (${um(b.level.zeit)})`,
  OB: (b) => `Zone ${px(b, b.level.bottom)}–${px(b, b.level.top)} (OB ${um(b.level.zeit)})`,
  'B&R': (b) => `Level ${px(b, b.level.preis)} (${um(b.level.zeit)}, Swing-BOS ${b.swingBos})`,
};
const kopf = (b) => `${b.art === 'pivot' ? '' : `${b.art} · `}${b.s.slice(0, 3)} M5 ${richtung(b)}, ${ORT[b.art](b)}`;
const STARTWORT = { LS: 'Berührung', OB: 'Retest', 'B&R': 'Retest' };
const HERKUNFT = {
  pivot: () => 'Beispiel der ersten Auswahl (gebrochenes Pivot, kein BOS-Level); geprüft wird nur die Kerze.',
  LS: (b) => `LS: Liquiditäts-Level, Berührung/Sweep ${um(b.start)}.`,
  OB: (b) => `OB: ${b.dir === 'bear' ? 'bärische' : 'bullische'} Zone, erkannt ${um(b.erkanntZeit)}, Retest der Zone ${um(b.start)}.`,
  'B&R': (b) => `B&R: Swing-BOS ${b.swingBos}, Break ${um(b.breakZeit)}, Retest ${um(b.start)}.`,
};
const ORDNUNG = { LS: 0, OB: 1, 'B&R': 2, pivot: 3 };
const nachArt = (liste) => [...liste].sort((x, y) => ORDNUNG[BEISPIELE[x.bsp ?? x].art] - ORDNUNG[BEISPIELE[y.bsp ?? y].art]);
const quelle = (b) => ({ asset: b.s, tf: 'M5' });
const abStart = (b, c) => c.filter((k) => k.time >= b.start);
// B&R: Linie vom Level-Pivot bis zum Retest (b.start = retest.zeit aus breakRetests, wie breakRetestLinie).
const levelLinie = (b, c, r) => (b.level.preis != null
  ? { levels: [{ dir: b.dir === 'bear' ? 1 : -1, price: b.level.preis, pivotTime: Math.max(b.level.zeit, c[0].time), endTime: b.art === 'B&R' ? b.start : c.at(-1).time, touched: !!r }] }
  : { zones: [{ top: b.level.top, bottom: b.level.bottom, startTime: Math.max(b.level.zeit, c[0].time), endTime: c.at(-1).time, dir: b.dir === 'bear' ? -1 : 1 }] });
// B&R: Ausschnitt ab dem Level-Pivot, oft Stunden vor dem Retest; schmalere Kerzen statt endlos scrollen. Den Retest zeigt das Linienende,
// ein eigener Marker direkt neben der Engulfing würde die Kerzen wieder auf Marker-Abstand spreizen.
const bild = (b) => (b.art === 'B&R' && b.candles.length > 60 ? { chart: { barSpacing: Math.max(3, Math.floor(1100 / b.candles.length)) } } : {});
const startMarker = (b) => (b.start && b.art !== 'B&R' ? [{ time: b.start, text: STARTWORT[b.art] }] : []);
const engulfingAt = (b, zeit) => ({ run: (c) => { const i = c.findIndex((k) => k.time === zeit); return isEngulfing(c[i - 1], c[i], b.dir); },
  overlay: (r) => ({ ...levelLinie(b, b.candles, r), markers: [...startMarker(b), { time: zeit, text: r ? 'Engulfing' : 'keine' }] }) });
const reaktion = (b) => ({ run: (c) => hasReactionFromLevel(b.level, abStart(b, c), b.dir, { instrument: b.s }),
  overlay: (r, c) => ({ ...levelLinie(b, c, r), markers: [...startMarker(b), ...(r ? [{ time: r.zeit, text: 'Engulfing' }] : [])] }) });
const pips = (b, x) => (x / (b.s === 'XAUUSD' ? 0.1 : 0.0001)).toFixed(1);
const GRUND = {
  schwach: (b, p, k) => `Farbe und Schluss stimmen, aber der Körper (${pips(b, Math.abs(k.close - k.open))}) ist kleiner als der Gegen-Docht `
    + `(${pips(b, b.dir === 'bear' ? Math.min(k.open, k.close) - k.low : k.high - Math.max(k.open, k.close))}).`,
  nichtJenseits: (b, p, k) => `Farbe stimmt, aber Schluss ${px(b, k.close)} liegt nicht ${b.dir === 'bear' ? `unter dem Tief ${px(b, p.low)}` : `über dem Hoch ${px(b, p.high)}`} der Kerze davor.`,
  farbe: (b) => `Kerze in Gegenfarbe (${b.dir === 'bear' ? 'grün' : 'rot'}).`,
};
const BRUCH = { LS: 'schließt jenseits des Levels', 'B&R': 'schließt jenseits des Levels', OB: 'erreicht mit dem Docht die ferne Kante der Zone' };
const bruchZeit = (b) => b.candles.at(-4).time; // Fenster endet 3 Kerzen nach dem Bruch (Auswahl)
const beispielFaelle = [
  ...nachArt(ENGULFING_JA).map(({ bsp, zeit }) => { const b = BEISPIELE[bsp];
    return { fn: 'isEngulfing', name: `${kopf(b)}: Engulfing ${um(zeit)}`, source: quelle(b), candles: b.candles, ...bild(b),
      description: `${HERKUNFT[b.art](b)} ${b.dir === 'bear' ? 'Bärische' : 'Bullische'} Engulfing um ${um(zeit)}.`, ...engulfingAt(b, zeit), expected: true }; }),
  ...nachArt(ENGULFING_NEIN).map(({ bsp, zeit, grund }) => { const b = BEISPIELE[bsp], i = b.candles.findIndex((k) => k.time === zeit);
    return { fn: 'isEngulfing', name: `${kopf(b)}: ${um(zeit)} keine Engulfing`, source: quelle(b), candles: b.candles, ...bild(b),
      description: `${HERKUNFT[b.art](b)} ${GRUND[grund](b, b.candles[i - 1], b.candles[i])}`, ...engulfingAt(b, zeit), expected: false }; }),
  ...nachArt(REAKTION_JA).map((bsp) => { const b = BEISPIELE[bsp];
    return { fn: 'hasReactionFromLevel', name: `${kopf(b)}: ${STARTWORT[b.art]} ${um(b.start)}, Reaktion ${um(b.reaktion.zeit)}`, source: quelle(b), candles: b.candles, ...bild(b),
      description: `${HERKUNFT[b.art](b)} Gesucht ab ${um(b.start)}; erste Engulfing ${um(b.reaktion.zeit)}.`, ...reaktion(b), expected: b.reaktion }; }),
  ...nachArt(REAKTION_NEIN).map((bsp) => { const b = BEISPIELE[bsp], t = bruchZeit(b);
    return { fn: 'hasReactionFromLevel', name: `${kopf(b)}: ${STARTWORT[b.art]} ${um(b.start)}, keine Reaktion, gebrochen ${um(t)}`, source: quelle(b), candles: b.candles, ...bild(b),
      description: `${HERKUNFT[b.art](b)} Gesucht ab ${um(b.start)}: ${um(t)} ${BRUCH[b.art]}, bevor eine Engulfing kommt. Das Level hat nicht gehalten.`,
      ...reaktion(b), expected: null }; }),
];

export default {
  docs: {
    candleBodyBeatsCounterWick: { text: 'Starke Kerze (M-OB-Stärke-Regel): Körper größer als der Docht der Gegenseite, bärisch der untere, bullisch der obere.',
      link: 'orderblöcke.md#stärke-regel-gültigkeit' },
    isEngulfing: { text: 'Engulfing aus zwei Kerzen: die zweite hat die Farbe der Richtung, schließt jenseits des Extrems der ersten (bärisch unter deren Tief) '
      + 'und ist stark (Körper größer als der Gegen-Docht).' },
    hasReactionFromLevel: { text: 'Reaktion von einem Level jeder Art (LS, B&R, OB): ab der ersten Berührung die erste Engulfing-Kerze in Reaktionsrichtung. '
      + 'Berührung eines Preis-Levels (LS, B&R): der Docht erreicht das Level, mindestens Gleichstand. Die Toleranz ist 0 Pip, ein knapp '
      + 'verfehltes Level zählt also nicht. Beispiel GBP 1H 11.12., Level 1,29706: Der Kerze um 10:00 fehlen 0,5 Pip, sie ist keine Berührung; '
      + 'die Kerze um 11:00 erreicht 1,29725 und ist die Berührung. 0 ist ein Startwert; er steht einmal als LEVEL_TOLERANZ_PIPS in '
      + 'src/chartTechnik/levelReaction.js und gilt für alle Zeiteinheiten, für diese Funktion und den B&R-Retest. '
      + 'Bricht ein Schluss jenseits des Levels vorher, gibt es keine Reaktion. '
      + 'Zone (OB): Berührung = Kerze in der Zone; erreicht ein Docht vorher die ferne Kante, ist der OB gebrochen und es gibt keine Reaktion. '
      + 'Gesucht wird ab LS-Berührung, OB-Retest bzw. B&R-Retest.' },
  },
  cases: [
    {
      fn: 'isEngulfing', name: 'GBP 1H 11.12.: nur 14:00 ist bärisch engulfing', source, candles: GBPUSD_H1_2026_12_11,
      description: '10:00 und 11:00 schließen nicht unter dem Tief davor, 12:00 ist ein Doji, 13:00 ist grün, 14:00 schließt unter 13:00 ohne großen unteren Docht.',
      run: (c) => ZEITEN.map((t) => isEngulfing(c[at(c, t) - 1], c[at(c, t)], 'bear')), expected: [false, false, false, false, true],
      overlay: (r) => ({ markers: ZEITEN.filter((_, i) => r[i]).map((t) => ({ time: berlin(t), text: 'Engulfing' })) }),
    },
    ...beispielFaelle.filter((c) => c.fn === 'isEngulfing'),
    {
      fn: 'candleBodyBeatsCounterWick', name: 'GBP 1H 11.12.: Doji 12:00 schwach, 14:00 stark', source, candles: GBPUSD_H1_2026_12_11,
      description: '12:00: Körper 0,6 Pip, unterer Docht 6 Pip. 14:00: Körper 20 Pip, unterer Docht 0,8 Pip.',
      run: (c) => ['12:00', '14:00'].map((t) => candleBodyBeatsCounterWick(c[at(c, t)], 'bear')), expected: [false, true],
    },
    {
      fn: 'hasReactionFromLevel', name: 'GBP 1H Level 1,29706 (09.12. 20:00): Berührung 11:00, Reaktion 14:00', source, candles: GBPUSD_H1_2026_12_11,
      description: 'Toleranz 0 (Philip: „Toleranz ist 0 und der algo soll diesen parameter verwenden“): 09:00 fehlen 1,3 Pip, 10:00 fehlen 0,5 Pip, beide keine Berührung. '
        + '11:00 erreicht 1,29725 und ist die Berührung. Die erste bärische Engulfing danach ist 14:00.',
      run: (c) => hasReactionFromLevel({ preis: 1.29706 }, c, 'bear', { instrument: 'GBPUSD' }),
      expected: { zeit: berlin('14:00'), beruehrung: berlin('11:00') },
      overlay: (r) => ({ levels: [{ dir: 1, price: 1.29706, pivotTime: berlin('00:00'), endTime: berlin('16:00'), touched: !!r }],
        markers: r ? [{ time: r.beruehrung, text: 'Berührung' }, { time: r.zeit, text: 'Engulfing' }] : [] }),
    },
    {
      fn: 'hasReactionFromLevel', name: 'EUR M5 27.11. Level 1,09549 (Tief 11:05): 15:40 knapp verfehlt, 0,1 Pip fehlen, Toleranz 0, keine Berührung',
      wackel: 'knapp verfehlt bei Toleranz 0; ob eine Toleranz gebraucht wird, zeigen Statistik-Läufe (Philip: „Erst nach Statistik-Lauf entscheiden, ob nötig“)',
      source: { asset: 'EURUSD', tf: 'M5' }, candles: EURUSD_M5_2026_11_27.filter((k) => k.time >= Date.parse('2026-11-27T10:45:00+01:00') / 1000 && k.time <= Date.parse('2026-11-27T16:00:00+01:00') / 1000),
      chart: { barSpacing: 8 },
      description: 'Gesucht ab dem Break 14:10. Das Hoch um 15:40 ist 1,09548, dem Level fehlen 0,1 Pip; bei Toleranz 0 ist das keine Berührung, '
        + 'bis 16:00 erreicht keine Kerze das Level, also keine Reaktion.',
      run: (c) => hasReactionFromLevel({ preis: 1.09549 }, c.filter((k) => k.time > Date.parse('2026-11-27T14:10:00+01:00') / 1000), 'bear', { instrument: 'EURUSD' }),
      expected: null,
      overlay: () => ({ levels: [{ dir: 1, price: 1.09549, pivotTime: Date.parse('2026-11-27T11:05:00+01:00') / 1000, endTime: Date.parse('2026-11-27T16:00:00+01:00') / 1000, touched: false }],
        markers: [{ time: Date.parse('2026-11-27T15:40:00+01:00') / 1000, text: '0,1 Pip fehlen' }] }),
    },
    ...beispielFaelle.filter((c) => c.fn === 'hasReactionFromLevel'),
  ],
};
