// Fälle Break & Retest. Format: test/chartTechnikCases.test.js. Spezifikation: test/breakRetest.test.js (Philips Beispiele).
// Nur Philips Beispiele an BOS-Levels (Philip: „bei B&R sind nur BOS LEvel erlaubt“); weitere Fälle nach seiner Entscheidung Swing/Intern.
import { breakRetests, breakRetestLinie, analyzeChain, strukturBos, internBos, swingRanges, internRanges } from './index.ts';
import { EURUSD_M5_2026_11_30 } from './caseCandles/eurusdM5_2026_11_30.js';
import { EURUSD_M5_2026_11_27 } from './caseCandles/eurusdM5_2026_11_27.js';
import { GBPUSD_H1_2026_12_09, GBPUSD_M5_2026_12_09, GBPUSD_H1_2026_11_12 } from './caseCandles/breakRetestBos.js';
import { GBPUSD_H1_2026_12_02, GBPUSD_M5_2026_12_07 } from './caseCandles/breakRetestTiefe.js';
import { GBPUSD_M5_2026_12_04, GBPUSD_M5_2026_12_01 } from './caseCandles/breakRetestFehlausbruch.js';
import { EURUSD_M5_2026_10_07 } from './caseCandles/breakRetestRetestExtrem.js';

const B = (s) => Date.parse(`${s}+01:00`) / 1000;
// Level-Linie vom Pivot bis zum Retest bzw. zur entscheidenden Kerze (breakRetestLinie), Richtung wie die Liquiditäts-Linien.
const gerundet = (l) => ({ ...l, preis: Math.round(l.preis * 1e5) / 1e5 });
const linie = (b) => { const l = breakRetestLinie(b); return { dir: b.level.typ === 'high' ? 1 : -1, price: l.preis, pivotTime: l.von, endTime: l.bis, touched: true }; };
const kurz = (x) => x && { richtung: x.richtung, level: x.level.zeit, break: x.break.zeit, retest: x.retest.zeit, target: x.target.zeit, engulfing: x.engulfing?.zeit ?? null, status: x.status, ende: x.ende };
const fall = (name, description, asset, tf, candles, sec, levelZeit, expected) => ({
  fn: 'breakRetests', name, description, source: { asset, tf }, candles, expected,
  // Lange Fälle (M5 über zwei Tage) schmaler statt kilometerbreit; den Retest zeigt das Linienende, ein eigener Marker neben der Engulfing
  // würde die Kerzen wieder auf Marker-Abstand spreizen (Philip: „die Candles sind total in die Breite verzerrt“).
  ...(candles.length > 150 ? { chart: { barSpacing: Math.max(2, Math.floor(1100 / candles.length)) } } : {}),
  run: (c) => kurz(breakRetests(c, { sec, instrument: asset }).find((x) => x.level.zeit === B(levelZeit))),
  overlay: (r, c) => {
    if (!r) return {};
    const b = breakRetests(c, { sec, instrument: asset }).find((x) => x.level.zeit === r.level);
    return { levels: b ? [linie(b)] : [], markers: [{ time: r.level, text: 'Level' }, { time: r.break, text: 'Break' }, ...(candles.length > 150 ? [] : [{ time: r.retest, text: 'Retest' }]), ...(r.engulfing ? [{ time: r.engulfing, text: 'Engulfing' }] : []), { time: r.target, text: 'Target' }] };
  },
});

// Eindringtiefe einer Kerze: Docht jenseits des Levels auf der Gegenseite, in Pips (wie RETEST_MAX_TIEFE_PIPS).
const tiefePips = (c, b, zeit) => {
  const k = c.find((x) => x.time === zeit), tiefe = b.richtung === 'short' ? k.high - b.level.preis : b.level.preis - k.low;
  return (tiefe * 1e4).toFixed(1).replace('.', ',');
};
// Philips Negativfälle: das Level ist für B&R erledigt (status 'verworfen' mit grund), es gibt dort kein B&R. Die Lib rechnet auf allen
// Kerzen (Swing-BOS braucht die Vorgeschichte), das Bild zeigt nur das Fenster um Break und entscheidende Kerze, ohne Scrollen.
// Kurze Marker-Texte: lange spreizen die Kerzen auf Marker-Abstand (libCaseChartGeometry) und der Break rutscht aus dem Bild.
const GRUND_TEXT = { fehlausbruch: 'Fehlausbruch', kein_fvg: 'keine FVG' };
const negativ = ({ name, description, asset = 'GBPUSD', tf = 'M5', sec = 300, alle, levelZeit, fenster, grund }) => {
  const erledigt = () => breakRetests(alle, { sec, instrument: asset, mitVerworfenen: true }).filter((x) => x.level.zeit === B(levelZeit));
  return {
    fn: 'breakRetests', name, description, source: { asset, tf }, candles: alle.filter((k) => k.time >= B(fenster[0]) && k.time <= B(fenster[1])),
    run: () => { const l = erledigt(); return { breakRetest: l.some((x) => x.status !== 'verworfen'), grund: l.find((x) => x.status === 'verworfen')?.grund ?? null }; },
    expected: { breakRetest: false, grund },
    overlay: (r, c) => {
      const v = erledigt().find((x) => x.status === 'verworfen');
      if (!v) return {};
      const imBild = (t) => c.some((k) => k.time === t), text = v.grund === 'retest_zu_tief' ? `${tiefePips(alle, v, v.ende)} Pip zu tief` : GRUND_TEXT[v.grund];
      return { levels: [linie(v)], markers: [...(imBild(v.level.zeit) ? [{ time: v.level.zeit, text: 'Level' }] : []), { time: v.break.zeit, text: 'Break' }, { time: v.ende, text }] };
    },
  };
};

export default {
  docs: {
    breakRetests: {
      text: 'Break & Retest an Swing-BOS-Levels der Struktur 2.0 (kein Intern-BOS, kein bloßes Pivot). Kein Entry-Signal. Break = erster Schluss jenseits. '
        + 'Retest = erste Berührung des Levels (Toleranz 0 Pip, wie bei hasReactionFromLevel beschrieben) nach dem Target-Extrem, ohne Pivot-Bedingung; '
        + 'der Kurs muss nach dem Break einmal weg gewesen sein (eine Kerze ohne Berührung), eine Kerze mit neuem Extrem setzt den Break fort. '
        + 'Target = Extrem in Break-Richtung seit dem Break. Gerechnet wird nur mit geschlossenen Kerzen: macht der Kurs vor einer Engulfing ein neues '
        + 'Extrem, wandern Target und Retest zur nächsten Berührung. Fix ist der B&R mit „hält“ oder „nicht gehalten“. Status: „wartet“ = Berührung ohne '
        + 'Engulfing; „hält“ = ab der Retest-Kerze eine Engulfing in Reaktionsrichtung (eine reicht, hasReactionFromLevel); „nicht gehalten“ = vor oder '
        + 'nach der Engulfing sticht ein Docht weiter durchs Level als RETEST_MAX_TIEFE_PIPS (dieselbe Schwelle wie „Retest zu tief“); ein Schluss durchs '
        + 'Level allein beendet nach dem Retest nichts; „Target erreicht“ = nach „hält“ das Target erreicht, danach ändert sich nichts mehr. '
        + 'Ein Level ist für B&R erledigt (kein B&R, kein zweiter Break): Fehlausbruch = Schluss zurück durchs Level, bevor der Kurs nach dem Break weg war; '
        + 'Retest zu tief = Docht der Retest-Kerze weiter durchs Level als RETEST_MAX_TIEFE_PIPS (vorläufig 1H 4 Pip, M5 2,2 Pip, Gold über strategyDistance; 4H 8 und M15 3 Pip sind ungemessene Platzhalter); '
        + 'kein impulsiver Break = bis zum Target keine FVG in Break-Richtung (Mindestgröße wie die OB-Erkennung), Break-Kerze frühestens als mittlere Kerze, '
        + 'deren ferne Kante jenseits des Levels liegt; das Level darf in der Lücke liegen.',
      link: 'marktstruktur.md#break--retest',
    },
    breakRetestLinie: { text: 'Linie eines Break & Retest auf dem Level-Preis: vom Level-Pivot (dessen Hoch bzw. Tief) bis zum Retest. '
      + 'Ohne Retest (verworfen, knapp verfehlt) endet sie an der Kerze mit dem knappsten Docht. '
      + 'Die Fallbilder der Lib-Doku zeichnen B&R-Level damit.' },
  },
  cases: [
    fall('EUR M5 27.11.: Tief 08:35 (Swing-BOS 3, Intern-BOS 2), Retest 13:15, Engulfing 13:50, Target erreicht',
      'Philip: „Break des Levels von 08:35, Retest um 13:15“. 09:15 berührt direkt nach dem Bruch, der Kurs war noch nicht weg: Fortsetzung des Breaks, kein Retest. Target ist das Tief 11:05, erreicht 14:10.',
      'EURUSD', 'M5', EURUSD_M5_2026_11_27, 300, '2026-11-27T08:35',
      { richtung: 'short', level: B('2026-11-27T08:35'), break: B('2026-11-27T09:10'), retest: B('2026-11-27T13:15'), target: B('2026-11-27T11:05'), engulfing: B('2026-11-27T13:50'), status: 'target', ende: B('2026-11-27T14:10') }),
    fall('GBP 1H Replay 11.12. 23:00: BOS-1-Level 09.12. 20:00, Retest 11.12. 11:00, Engulfing 14:00, hält',
      'Philip: „Das BOS-1-Level vom 09.12. 20:00 wird nach unten gebrochen, dann retestet, und das Level hält. Nächstes Target ist das Tief vom 11.12. um 05:00.“',
      'GBPUSD', '1H', GBPUSD_H1_2026_12_09, 3600, '2026-12-09T20:00',
      { richtung: 'short', level: B('2026-12-09T20:00'), break: B('2026-12-10T15:00'), retest: B('2026-12-11T11:00'), target: B('2026-12-11T05:00'), engulfing: B('2026-12-11T14:00'), status: 'haelt', ende: null }),
    fall('GBP M5 Replay 11.12. 23:00: dasselbe Level (Pivot 20:15, Swing-BOS 6), Engulfing 11:10, hält',
      'Dasselbe Level wie im 1H-Fall auf M5. Target ist das Tief der 1H-Kerze 11.12. 05:00 (M5 05:10). Retest 11:05 (Hoch 1,29725); '
        + 'das Pivot 10:00 fehlt 0,5 Pip und zählt bei Toleranz 0 nicht.',
      'GBPUSD', 'M5', GBPUSD_M5_2026_12_09, 300, '2026-12-09T20:15',
      { richtung: 'short', level: B('2026-12-09T20:15'), break: B('2026-12-10T15:30'), retest: B('2026-12-11T11:05'), target: B('2026-12-11T05:10'), engulfing: B('2026-12-11T11:10'), status: 'haelt', ende: null }),
    fall('GBP 1H: BOS-4-Level 12.11. 04:00, Retest 13.11. 15:00, Engulfing 16:00, Target erreicht',
      'Philip: „GBP 1h TF · BOS-4 12.11. 04:00 · B&R mit candles 13.11. 14:00, 13.11. 15:00“ und „warum gilt die 13.11. 14:00 nicht schon als Retest '
        + 'Berührung?“. Seit der Regel „erste Berührung nach dem Target-Extrem“ ist 14:00 der Retest (Target Tief 13:00). Die Engulfing 16:00 erreicht '
        + 'zugleich das Target. Der Fallname stammt von vor der Regeländerung, er bleibt wegen des Kommentars.',
      'GBPUSD', '1H', GBPUSD_H1_2026_11_12, 3600, '2026-11-12T04:00',
      { richtung: 'short', level: B('2026-11-12T04:00'), break: B('2026-11-12T15:00'), retest: B('2026-11-13T14:00'), target: B('2026-11-13T13:00'), engulfing: B('2026-11-13T16:00'), status: 'target', ende: B('2026-11-13T16:00') }),
    {
      fn: 'breakRetests', name: 'EUR M5 27.11.: Tief 11:05 (1,09549), 15:40 knapp verfehlt: 0,1 Pip fehlen, Toleranz 0, kein Retest',
      wackel: 'knapp verfehlt bei Toleranz 0; ob eine Toleranz gebraucht wird, zeigen Statistik-Läufe (Philip: „Erst nach Statistik-Lauf entscheiden, ob nötig“)',
      description: 'Philip nannte „Break des Levels von 11:05, Retest um 15:40“. Das Hoch um 15:40 ist 1,09548, dem Level fehlen 0,1 Pip. '
        + 'Bei Toleranz 0 zählt knapp verfehlt nicht: kein B&R. Die Lib meldet 15:40 nur als verworfenen Kandidaten (retest_knapp_verfehlt). '
        + 'Unabhängig davon ist 11:05 kein Swing-BOS-Level.',
      source: { asset: 'EURUSD', tf: 'M5' }, candles: EURUSD_M5_2026_11_27.filter((k) => k.time >= Date.parse('2026-11-27T10:45:00+01:00') / 1000 && k.time <= Date.parse('2026-11-27T16:00:00+01:00') / 1000),
      chart: { barSpacing: 8 },
      run: (c) => {
        const alle = breakRetests(c, { sec: 300, instrument: 'EURUSD', mitVerworfenen: true }).filter((x) => x.level.zeit === B('2026-11-27T11:05'));
        const k = alle.find((x) => x.kandidat?.zeit === B('2026-11-27T15:40'));
        return { br: alle.some((x) => x.status !== 'verworfen'), kandidat: k && { zeit: k.kandidat.zeit, preis: k.kandidat.preis, grund: k.grund, fehltPips: Math.round(k.fehltPreis * 1e5) / 10 } };
      },
      expected: { br: false, kandidat: { zeit: B('2026-11-27T15:40'), preis: 1.09548, grund: 'retest_knapp_verfehlt', fehltPips: 0.1 } },
      overlay: (r, c) => ({ levels: breakRetests(c, { sec: 300, instrument: 'EURUSD', mitVerworfenen: true })
        .filter((x) => x.level.zeit === B('2026-11-27T11:05') && x.kandidat?.zeit === B('2026-11-27T15:40')).map(linie),
        markers: [{ time: B('2026-11-27T11:05'), text: 'Level' }, { time: B('2026-11-27T14:10'), text: 'Break' }, { time: B('2026-11-27T15:40'), text: '0,1 Pip fehlen' }] }),
    },
    {
      fn: 'breakRetestLinie', name: 'GBP 1H: Level 09.12. 20:00 bis Retest 11.12. 11:00',
      description: 'Philip: „bei B&R bitte ne Linie vom Level.low /high bis zum retest ziehen“. Die Linie liegt auf dem Level-Preis, beginnt am Pivot und endet am Retest.',
      source: { asset: 'GBPUSD', tf: '1H' }, candles: GBPUSD_H1_2026_12_09,
      run: (c) => gerundet(breakRetestLinie(breakRetests(c, { sec: 3600, instrument: 'GBPUSD' }).find((x) => x.level.zeit === B('2026-12-09T20:00')))),
      expected: { preis: 1.29706, von: B('2026-12-09T20:00'), bis: B('2026-12-11T11:00') },
      overlay: (r) => ({ levels: [{ dir: -1, price: r.preis, pivotTime: r.von, endTime: r.bis, touched: true }], markers: [{ time: r.bis, text: 'Retest' }] }),
    },
    {
      fn: 'breakRetestLinie', name: 'EUR M5 27.11.: ohne Retest endet die Linie an der knapp verfehlten Kerze 15:40',
      description: 'Verworfener Fall (0,1 Pip fehlen, Toleranz 0): die Linie endet an der Kerze, die den Fall entschieden hat.',
      source: { asset: 'EURUSD', tf: 'M5' }, candles: EURUSD_M5_2026_11_27.filter((k) => k.time >= B('2026-11-27T10:45') && k.time <= B('2026-11-27T16:00')),
      chart: { barSpacing: 8 },
      run: (c) => gerundet(breakRetestLinie(breakRetests(c, { sec: 300, instrument: 'EURUSD', mitVerworfenen: true })
        .find((x) => x.level.zeit === B('2026-11-27T11:05') && x.kandidat?.zeit === B('2026-11-27T15:40')))),
      expected: { preis: 1.09549, von: B('2026-11-27T11:05'), bis: B('2026-11-27T15:40') },
      overlay: (r) => ({ levels: [{ dir: -1, price: r.preis, pivotTime: r.von, endTime: r.bis, touched: true }], markers: [{ time: r.bis, text: 'knapp verfehlt' }] }),
    },
    // Wackelkandidat: Philip nannte „Break des Levels von 09:00, Retest um 13:05“; dort liegt kein BOS („ah madig, da ist tatsächlich kein BOS dran“).
    // Negativfall unter Beobachtung, ob B&R ohne BOS gebraucht wird, zeigt ein Statistik-Lauf.
    (() => {
      const asOf = B('2026-11-30T14:00'), level = B('2026-11-30T09:00');
      const chain = analyzeChain({ instrument: 'EURUSD', '5m': EURUSD_M5_2026_11_30 }, { chain: ['M5'] });
      const swing = strukturBos(chain, { tf: 'M5', asOf }), intern = internBos(chain, { tf: 'M5', asOf });
      const br = breakRetests(EURUSD_M5_2026_11_30, { sec: 300, instrument: 'EURUSD', asOf }).find((x) => x.level.zeit === level);
      // Philips Level ohne BOS: Linie und Marker aus seinen Angaben (Tief 09:00 bis Retest 13:05), Break = erster Schluss darunter.
      const tief = EURUSD_M5_2026_11_30.find((k) => k.time === level), bruch = EURUSD_M5_2026_11_30.find((k) => k.time > level && k.close < tief.low);
      const fenster = EURUSD_M5_2026_11_30.filter((k) => k.time >= B('2026-11-30T06:00'));
      return {
        fn: 'breakRetests', name: 'Wackelkandidat · EUR M5 30.11.: Tief 09:00 (1,09098), Retest 13:05, kein BOS-Level, kein B&R',
        wackel: 'Philip sah hier ein B&R; ob B&R ohne BOS gebraucht wird, zeigen erst Statistik-Läufe',
        description: 'Philip: „Break des Levels von 09:00, Retest um 13:05“. Die Struktur 2.0 der Lib (M5, Stand 14:00) hat am Tief 09:00 weder einen '
          + 'Swing- noch einen Intern-BOS: Im Bild stehen Swing-Zickzack (durchgezogen), Intern-Zickzack (gestrichelt) und alle BOS-Strecken, die die Lib '
          + 'im Umfeld kennt. Die Linie 09:00 bis 13:05 ist das Level mit Break und Retest, wie Philip es nennt. Weil B&R nur an Swing-BOS-Levels gilt, findet die Lib hier kein B&R.',
        source: { asset: 'EURUSD', tf: 'M5' }, candles: fenster, chart: { barSpacing: 8 },
        run: () => ({ swingBos: swing.some((b) => b.zeit === level), internBos: intern.some((b) => b.level.zeit === level), breakRetest: !!br }),
        expected: { swingBos: false, internBos: false, breakRetest: false },
        overlay: () => ({
          levels: [{ dir: -1, price: tief.low, pivotTime: level, endTime: B('2026-11-30T13:05'), touched: true }],
          markers: [{ time: level, text: 'Level 09:00' }, { time: bruch.time, text: 'Break' }, { time: B('2026-11-30T13:05'), text: 'Retest 13:05' }],
          struktur: { tf: 'M5', sec: 300, asOf, bos: swing, internBos: intern, swing: swingRanges(chain, { tf: 'M5', asOf }), intern: internRanges(chain, { tf: 'M5', asOf }) },
        }),
      };
    })(),
    negativ({ name: 'GBP 1H: Level 02.12. 17:00 (1,30002), Break 03.12. 02:00, Retest 04.12. 14:00 sticht 13,5 Pip durchs Level, nicht gehalten',
      description: 'Philip: „retest 04.12. 14:00 ist viel zu tief · dh zu krasser abstand zum level 02.12. 17:00“ und „zu tief heißt erledigt. ist einfach kein B&R“. '
        + 'Die Kerze sticht mit dem Hoch 1,30137 13,5 Pip über das gebrochene Tief, mehr als RETEST_MAX_TIEFE_PIPS (1H, vorläufig 4 Pip): kein B&R.',
      tf: '1H', sec: 3600, alle: GBPUSD_H1_2026_12_02, levelZeit: '2026-12-02T17:00', fenster: ['2026-12-02T14:00', '2026-12-04T18:00'], grund: 'retest_zu_tief' }),
    negativ({ name: 'GBP M5 07.12.: Level 11:00 (1,29923), Break 13:35, 14:30 sticht 2,5 Pip durchs Level, kein Retest',
      description: 'Philip: „ist KEIN retest, das ist zu tief. egal was ihr da messt, das darf nicht dabei sein“. Das Hoch 14:30 (1,29948) liegt 2,5 Pip '
        + 'über dem gebrochenen Tief, mehr als RETEST_MAX_TIEFE_PIPS (M5, vorläufig 2,2 Pip): kein B&R.',
      alle: GBPUSD_M5_2026_12_07, levelZeit: '2026-12-07T11:00', fenster: ['2026-12-07T10:45', '2026-12-07T15:00'], grund: 'retest_zu_tief' }),
    negativ({ name: 'GBP M5 07.12.: Level 10:20 (1,30046), Break 10:35, 12:15 sticht 2,8 Pip durchs Level, kein Retest',
      description: 'Philip: „auch viel zu tief“. Das Hoch 12:15 (1,30074) liegt 2,8 Pip über dem gebrochenen Tief, mehr als RETEST_MAX_TIEFE_PIPS (M5, vorläufig 2,2 Pip): kein B&R.',
      alle: GBPUSD_M5_2026_12_07, levelZeit: '2026-12-07T10:20', fenster: ['2026-12-07T10:00', '2026-12-07T12:45'], grund: 'retest_zu_tief' }),
    negativ({ name: 'GBP M5 07.12.: Hoch 04.12. 14:35 (1,30137), 09:35 schließt 0,2 Pip darüber, 09:55 wieder darunter, kein Break',
      description: 'Philip: „gbp M5 bullischer Break 07.12. 09:35: das ist kein break · denn das Level 04.12. 14:35 wird nicht erfolgreich nach oben gebrochen“. '
        + '09:35 schließt 0,2 Pip über dem Level, alle Kerzen danach berühren es noch, 09:45 schließt genau auf dem Level: Schluss zurück, bevor der Kurs '
        + 'weg war (Fehlausbruch). Das Level ist damit für B&R erledigt (Philip: „nein man“ auf einen zweiten Break).',
      alle: GBPUSD_M5_2026_12_04, levelZeit: '2026-12-04T14:35', fenster: ['2026-12-07T08:40', '2026-12-07T10:45'], grund: 'fehlausbruch' }),
    negativ({ name: 'GBP M5 01.12.: Tief 14:45 (1,30341), 15:00 schließt 1,5 Pip darunter, 15:10 wieder darüber, kein Break',
      description: 'Philip: „gbp M5 break 01.12. 15:00 · des BOS Levels 01.12. 14:45 · ist ein negativ beispiel. ich sehe mehrere gründe“. 15:10 schließt '
        + 'wieder über dem Level, bevor der Kurs weg war (Fehlausbruch): das Level ist erledigt, auch der echte Bruch um 16:00 ergibt kein B&R mehr.',
      alle: GBPUSD_M5_2026_12_01, levelZeit: '2026-12-01T14:45', fenster: ['2026-12-01T14:15', '2026-12-01T16:30'], grund: 'fehlausbruch' }),
    // Philip zum Fall: „keine ahnung woher diese regel kommt, aber das ist quatsch. die 07:00 candle schafft es nicht einen Preis höher zu drücken als
    // die 06:55 candle, also wüsste ich nciht wo das Problem ist.“ und „bitte als positives Beispiel aufnehmen“. Urteil zu diesem Fall, keine
    // Regel: der Schluss 07:00 beendet das B&R nicht. Bestätigter Positivfall (Spec in test/breakRetest.test.js). Oktober = MESZ.
    (() => {
      const S = (t) => Date.parse(`2026-10-07T${t}+02:00`) / 1000, alle = EURUSD_M5_2026_10_07;
      const b = () => breakRetests(alle, { sec: 300, instrument: 'EURUSD' }).find((x) => x.level.zeit === S('04:20'));
      const pips = (p) => Math.round(p * 1e5) / 10;
      return {
        fn: 'breakRetests', name: 'EUR M5 07.10.: Tief 04:20 (1,12330), Retest 06:55, 07:00 schließt darüber ohne höheres Hoch, Engulfing 07:10, Target erreicht',
        description: 'Philip: „die 07:00 candle schafft es nicht einen Preis höher zu drücken als die 06:55 candle, also wüsste ich nciht wo das Problem ist.“ und „bitte als positives Beispiel aufnehmen“. '
          + 'Urteil zum Fall: der Schluss 07:00, 0,5 Pip über dem Level, beendet das B&R nicht; kein Docht sticht weiter als die Tiefen-Schwelle (2,2 Pip). '
          + 'Engulfing 07:10, Target (Tief 06:25, 1,12279) um 07:25 erreicht.',
        source: { asset: 'EURUSD', tf: 'M5' }, candles: alle.filter((k) => k.time >= S('04:15') && k.time <= S('07:25')),
        run: () => {
          const x = b(), k = (t) => alle.find((c) => c.time === t);
          return x && { status: x.status, break: x.break.zeit, retest: x.retest.zeit, engulfing: x.engulfing?.zeit ?? null, ende: x.ende,
            retestTiefePips: pips(k(x.retest.zeit).high - x.level.preis) };
        },
        expected: { status: 'target', break: S('06:15'), retest: S('06:55'), engulfing: S('07:10'), ende: S('07:25'), retestTiefePips: 0.9 },
        // Retest = Linienende (06:55), Target nennt die Beschreibung: weitere Marker spreizten die Kerzen und schöben das Level aus dem Bild.
        overlay: (r) => r ? { levels: [linie(b())], markers: [{ time: S('04:20'), text: 'Level' }, { time: r.break, text: 'Break' }, { time: r.engulfing, text: 'Engulfing' }] } : {},
      };
    })(),
  ],
};
