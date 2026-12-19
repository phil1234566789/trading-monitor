// Struktur 2.0: eine Ebene (4H, 1H, M15 oder M5) nach marktstruktur.md, CHoCH-Abschnitt.
// Ergebnis ist eine Liste von Phasen-Einträgen mit knownAt: Ein rückwirkender Eintrag färbt ältere
// Zeit um, ohne den früheren Stand zu löschen. So bleibt jede Abfrage as-of (Replay, DOB).
import { BAR_SEC, findFractals, firstAfter } from './pivots.js';
import { internerZickzack } from './internerZickzack.js';
import { letztesHl, reichtRuecklauf } from './ruecklauf.js';
import { wilderAtrValues } from '../atr.js';

// Zwei-BOS-Wende: Bricht ein Schluss zwei verschiedene Levels (internes Pivot und Schenkel-Start), zählt das als zwei BOS.
// Philip hat das so entschieden, ist sich aber ausdrücklich unsicher; false = eine Kerze zählt höchstens einen BOS.
export const ZWEI_BOS_JE_LEVEL = true;

export const NAME = { 1: 'up', [-1]: 'down' };
export const DIR = { up: 1, down: -1 };
const beyond = (price, level, d) => (d > 0 ? price > level : price < level);
const typOf = d => (d > 0 ? 'high' : 'low');

export function analyzeLevel(candles, { tf, periode = 2, toleranz = 0.25, konsolidierung = true, protectedSchenkel = false, internerSchenkel = false, obs = null } = {}) {
  const sec = BAR_SEC[tf];
  if (!sec) throw new Error(`structure2: unbekannte Zeitebene ${tf}`);
  const atr = wilderAtrValues(candles);
  // Periode = Kerzen je Seite des Fraktals; ein Pivot steht erst so viele Kerzen später fest.
  const pivots = findFractals(candles, sec, periode);
  const queue = [...pivots].filter(p => p.knownAt < Infinity).sort((a, b) => a.knownAt - b.knownAt || a.zeit - b.zeit);
  const records = [], events = [], seq = [], konsolIntervals = [];
  const s = { trend: 0, phase: null, prot: null, ext: null, choch: null, konsol: null, bosZeit: -Infinity, runExt: null, korrs: [], prots: [] };
  const swept = new Set();
  let T = 0;
  // Interne Schenkel (internerZickzack): ihre Starts sind die Kandidaten für das HL der Korrektur (letztesHl), auf 1H auch für die Schenkel-Wende
  // (legs: je Richtung der jüngste bis T bekannte).
  const intern = internerZickzack({ tf, sec, candles, pivots }, { obs });
  const internLegs = intern.segments.filter(x => x.start);
  const internBos = internerSchenkel ? intern.bos : [];
  const legs = { 1: null, [-1]: null };
  // gegen: interne BOS je Richtung seit dem letzten internen BOS der Gegenrichtung (Zwei-BOS-Wende).
  const gegen = [];
  let li = 0, bi = 0;

  // Jedes Protected (ein BOS = ein Eintrag) bleibt gemerkt: Scheitert ein CHoCH, gilt das jüngste noch ungebrochene wieder.
  const schuetze = (p, ersetzt = false) => { s.prot = p; if (!p) return; if (ersetzt && s.prots.length) s.prots[s.prots.length - 1] = p; else s.prots.push(p); };
  const lastOf = typ => { for (let i = seq.length - 1; i >= 0; i--) if (seq[i].typ === typ) return seq[i]; return null; };
  const pv = p => (p ? { zeit: p.zeit, preis: p.preis } : null);
  const rec = (von, phase, richtung, status) => records.push({
    von, phase, richtung, status, knownAt: T, protected: pv(s.prot),
    choch: phase === 'unbestaetigt' && s.choch ? { zeit: s.choch.zeit, extZeit: s.choch.ext.zeit } : null,
    // Beginn des laufenden Trends: Kind-Signale davor gehören zur vorigen Eltern-Phase (Hysterese, chain.js).
    trendVon: s.trendVon ?? null,
  });
  const emit = (von, phase, status = 'bestaetigt') => rec(von, phase, s.trend ? NAME[s.trend] : null, status);
  // Rückwirkend umfärben; Konsolidierungen ab dem Ursprung bleiben stehen (Korrektur erst ab ihrem Ende).
  // Ein Stapel wird nach von sortiert geschrieben: ownPhaseAt nimmt den zuletzt geschriebenen Eintrag.
  const retro = (segs, richtung) => {
    const phaseAtT = t => segs.filter(([v]) => v <= t).at(-1)?.[1];
    const out = [...segs];
    for (const k of konsolIntervals) {
      if (k.bis <= segs[0][0]) continue;
      out.push([Math.max(k.von, segs[0][0]), 'konsolidierung'], [k.bis, phaseAtT(k.bis)]);
    }
    out.sort((a, b) => a[0] - b[0]);
    for (const [von, phase] of out) rec(von, phase, richtung, 'rueckwirkend');
  };
  // level (nur BOS): das gebrochene Pivot, für die Zeichnung. Fehlt es, war es kein Pivot-Bruch (4H-CHoCH, Konsolidierungs-Ausbruch).
  // von (nur BOS): Beginn des Schenkels, in dem der BOS liegt; danach werden sie nummeriert (h4Analyse.js, strukturBos).
  const event = (typ, zeit, preis, richtung, extra = {}) => events.push({ typ, zeit, preis, richtung, knownAt: T, ...extra });
  // BOS im laufenden Gegenschenkel (Korrektur, unbestätigt): Schluss hinter sein letztes ungebrochenes Extrem-Pivot, dieselbe Regel
  // wie im Trend. Nur Anzeige, deshalb nicht in events: chain.js und context.js lesen 'bos' als Trend-BOS.
  const schenkelBos = [];
  let leg = null;
  const legPivot = p => {
    if (!leg || p.typ !== typOf(leg.d) || p.zeit <= leg.von) return;
    if (!leg.ext || leg.ext.broken || beyond(p.preis, leg.ext.preis, leg.d)) leg.ext = { ...p, broken: false };
  };
  function legClose(c) {
    const von = !s.trend ? null : s.phase === 'unbestaetigt' ? s.choch.ext.zeit : s.phase === 'korrektur' ? s.korrs.at(-1)?.ext.zeit : null;
    if (von == null) return;
    if (leg?.von !== von || leg.d !== -s.trend) { leg = { von, d: -s.trend, ext: null }; seq.forEach(legPivot); }
    if (leg.ext && !leg.ext.broken && beyond(c.close, leg.ext.preis, leg.d)) {
      leg.ext.broken = true;
      schenkelBos.push({ typ: 'bos', zeit: c.time, preis: c.close, richtung: NAME[leg.d], knownAt: T, level: pv(leg.ext), von });
    }
  }

  // Neuer Trend ab Kerze von; der beendete bleibt als s.vor gemerkt (nurKorrektur setzt ihn fort).
  function beginne(d, von) {
    s.vor = s.trend ? { d: s.trend, von: s.trendVon, start: s.start, prots: [...s.prots], vor: s.vor } : null;
    const k = candles[firstAfter(candles, von) - 1];
    s.trend = d; s.trendVon = von; s.start = d > 0 ? k.low : k.high;
  }

  function setExt(p) {
    if (!s.trend || p.typ !== typOf(s.trend)) return;
    if (!s.ext || s.ext.broken || beyond(p.preis, s.ext.preis, s.trend)) { s.ext = { ...p, broken: false }; s.runExt = null; }
  }

  function addPivot(p) {
    const last = seq.at(-1);
    if (last && last.typ === p.typ) {
      // Zwei gleichartige Pivots hintereinander: nur das extremere zählt.
      if (!beyond(p.preis, last.preis, p.typ === 'high' ? 1 : -1)) return;
      seq[seq.length - 1] = p;
    } else seq.push(p);
    setExt(p);
    legPivot(p);

    if (s.konsol) {
      s.konsol.hi = Math.max(s.konsol.hi, p.typ === 'high' ? p.preis : -Infinity);
      s.konsol.lo = Math.min(s.konsol.lo, p.typ === 'low' ? p.preis : Infinity);
    } else if (konsolidierung && s.phase !== 'unbestaetigt') {
      const prev = seq.length >= 3 ? seq[seq.length - 3] : null;
      // „Gleich“ = innerhalb 0,25 × ATR der eigenen Ebene (Regler).
      if (prev && Math.abs(p.preis - prev.preis) <= toleranz * (atr[p.idx] ?? 0)) {
        const inside = seq.slice(seq.length - 3);
        s.konsol = {
          von: prev.zeit,
          hi: Math.max(...inside.filter(x => x.typ === 'high').map(x => x.preis)),
          lo: Math.min(...inside.filter(x => x.typ === 'low').map(x => x.preis)),
        };
        s.phase = 'konsolidierung';
        emit(prev.zeit, 'konsolidierung', 'rueckwirkend');
      }
    }
    // Protected = das Gegen-Pivot, aus dem der letzte BOS kam; es steht oft erst nach dem BOS fest.
    if (!protectedSchenkel && s.trend && s.phase !== 'unbestaetigt' && p.typ === typOf(-s.trend) && p.zeit < s.bosZeit
      && (!s.prot || p.zeit > s.prot.zeit)) {
      schuetze(p, true);
      if (!s.konsol) emit(T - sec, s.phase);
    }

    korrekturPivot(p);

    if (s.phase === 'unbestaetigt') {
      const d = s.trend, ch = s.choch;
      // Schenkel-Extrem des CHoCH: Gegen-Pivots jenseits des gebrochenen Protected Pivots.
      if (p.typ === typOf(-d) && p.zeit > ch.ext.zeit && beyond(p.preis, ch.level, -d)
        && (!ch.leg || beyond(p.preis, ch.leg.preis, -d))) { ch.leg = p; ch.rueck = null; }
      if (p.typ === typOf(d) && ch.leg && p.zeit > ch.leg.zeit) ch.rueck = p;
    }
  }

  // Korrektur (Philip, 01.12., marktstruktur.md › Konsolidierung vs. Korrektur): Gegenschenkel vom
  // Trend-Extrem (tiefstes LL seit Trendbeginn = Range-Low) bis zum extremsten Gegen-Pivot danach. Gilt ab
  // dem bestätigten Extrem-Pivot; steht das Gegen-Pivot fest, ist ab dort rückwirkend wieder Trend.
  // Rücksetzer von einem weniger extremen Tief bleiben Trend, auch nach einer beendeten Korrektur
  // (XAU 4H 03.03. 15:00 → 04.03. 11:00 ist Abwärts, das Range-Low 02.02. hält). Verlängert wird eine
  // Korrektur nur per Schluss hinter ihr Gegen-Pivot (onClose), ein Docht ist ein Sweep (unten).
  // Der Trend läuft erst nach einem BOS der Korrektur weiter: Schluss hinter ihr letztes HL (im Downtrend; letztesHl), ohne
  // HL und auf 4H hinter ihr letztes Tief vor dem Gegen-Pivot, dann rückwirkend ab dem Gegen-Pivot. Ein Schenkel ohne
  // inneres Tief hat keine Struktur zu brechen: dort läuft der Trend ab dem Gegen-Pivot sofort weiter.
  // Ohne BOS bleibt es Korrektur (XAU 4H: Hoch 25.03. 02:00 bestätigt, aber kein Schluss unter das Tief davor).
  function abschluss(k, x, bis) {
    if (!k?.gegen || k.zu) return;
    const hl = protectedSchenkel ? null : letztesHl(internLegs.filter(l => l.start.zeit < k.gegen.zeit), candles, { d: -s.trend, anker: k.ext, stand: T, bis });
    // Eigener Fall, kein HL: Solange es keins gibt (auf 4H immer), beendet der Schluss unter dem letzten Tief der Korrektur sie
    // (EUR M5 03.12., test/structure2BosSchenkel.test.js). Annahme Mainchat, Philip zeigen.
    const grenze = hl ?? seq.filter(q => q.typ === typOf(s.trend) && q.zeit > k.ext.zeit && q.zeit < k.gegen.zeit).at(-1);
    if (grenze && !beyond(x, grenze.preis, s.trend)) return;
    k.zu = true;
    s.phase = NAME[s.trend];
    retro([[k.ext.zeit, 'korrektur'], [k.gegen.zeit, NAME[s.trend]]], NAME[s.trend]);
  }
  // Gegen-Pivot steht erst Kerzen später fest: Schlüsse dazwischen zählen für den BOS mit.
  function setzeGegen(k, p) {
    Object.assign(k, { gegen: p, zu: false });
    s.phase = 'korrektur';
    retro([[k.ext.zeit, 'korrektur']], NAME[s.trend]);
    for (const c of candles) if (c.time > p.zeit && c.time + sec <= T && !k.zu) abschluss(k, c.close, c.time);
  }

  function korrekturPivot(p) {
    const d = s.trend;
    if (!d || s.konsol || s.phase === 'unbestaetigt') return;
    const ks = s.korrs, k = ks.at(-1);
    if (p.typ === typOf(d)) {
      const ab = s.trendVon ?? -Infinity;
      const frueher = seq.filter(q => q !== p && q.typ === p.typ && q.zeit >= ab && q.zeit < p.zeit);
      if (frueher.some(q => !beyond(p.preis, q.preis, d))) return;
      // Ein neues Trend-Extrem beendet alle früheren Korrekturen: Ein späterer Bruch öffnet nur noch diese.
      // max ab dem Extrem nachholen: Das Pivot steht erst Kerzen später fest, deren Gegen-Extrem zählt schon mit
      // (XAU 4H Tief 19.11. 03:00: Hoch 07:00 bei 3.742,46, nicht erst die Kerzen ab der Bestätigung).
      let max = null;
      for (const c of candles) if (c.time > p.zeit && c.time + sec <= T) {
        const v = d > 0 ? c.low : c.high;
        if (!max || beyond(v, max.preis, -d)) max = { zeit: c.time, preis: v };
      }
      s.korrs = [{ ext: p, gegen: null, max, zu: false }];
      s.phase = 'korrektur';
      rec(p.zeit, 'korrektur', NAME[d], 'rueckwirkend');
      return;
    }
    // Docht hinter das Gegen-Pivot ohne Schluss dahinter (sonst wäre sie in onClose wieder offen): LQ-Sweep.
    // Das Sweep-Pivot wird das sichtbare Ende, ab dort Trend; Bruch-Schwelle bleibt das alte Pivot
    // (XAU 4H: LS 11.02. 11:00 über 04.02. 07:00, danach Abwärts, bis 20.02. 19:00 über 04.02. schließt).
    if (k?.gegen && p.zeit > k.gegen.zeit && beyond(p.preis, k.gegen.preis, -d)) {
      k.bruch ??= k.gegen;
      setzeGegen(k, p);
      return;
    }
    // Eine wieder geöffnete Korrektur (onClose) endet erst an einem Gegen-Pivot jenseits des alten.
    const ziel = k && !k.gegen && p.zeit > k.ext.zeit && (!k.alt || beyond(p.preis, k.alt.preis, -d)) ? k : null;
    if (!ziel) return;
    setzeGegen(ziel, p);
  }

  // HTF-CHoCH-Level: das extremste Gegen-Pivot des letzten Bruchschenkels, wenn es 0,382 des Trends erreicht, sonst das
  // jüngere davor, das es erreicht, sonst bleibt das alte. Das Fib läuft vom Trendstart zum Trend-Extrem mit
  // (fibonacci.md): beim BOS eingefroren, blieb das Level hängen, obwohl der Trend danach weiterlief.
  function chochLevel(c) {
    const d = s.trend, B = s.bruch;
    const k0 = candles.find(k => k.time === s.trendVon);
    const start = k0 ? (d > 0 ? k0.low : k0.high) : B.alt.preis;
    let extr = d > 0 ? c.high : c.low;
    for (const k of candles) if (k.time > s.trendVon && k.time <= c.time) extr = d > 0 ? Math.max(extr, k.high) : Math.min(extr, k.low);
    const reicht = p => reichtRuecklauf(start, extr, p.preis);
    const pool = seq.filter(p => p.typ === typOf(-d) && p.zeit > B.alt.zeit && p.zeit < B.bis);
    const seit = pool.filter(p => p.zeit > B.von);
    const kand = seit.reduce((x, p) => (beyond(p.preis, x.preis, -d) ? p : x), seit[0]);
    const neu = kand && reicht(kand) ? kand : pool.filter(p => (!kand || p.zeit < kand.zeit) && reicht(p)).at(-1);
    if (!neu || neu.zeit <= s.prot.zeit) return false;
    s.prot = neu;
    return true;
  }

  function bos(c, d) {
    // BOS mitten in der Korrektur, bevor ihr Gegen-Pivot feststeht: sie endet am extremsten Kurs seit dem Extrem.
    const offen = s.phase === 'korrektur' && s.korrs.at(-1) && !s.korrs.at(-1).zu ? s.korrs.at(-1) : null;
    s.korrs = [];
    // LTF: das letzte Gegen-Pivot, dort soll ein früher Trendwechsel handelbar sein. HTF: siehe chochLevel.
    if (protectedSchenkel && s.prot) {
      s.bruch = { von: s.ext.zeit, alt: s.prot, bis: c.time };
      chochLevel(c);
    } else schuetze(lastOf(typOf(-d)));
    s.ext.broken = true; s.bosZeit = c.time; s.runExt = null; track(c);
    s.phase = NAME[d];
    event('bos', c.time, c.close, NAME[d], { level: pv(s.ext), von: s.trendVon });
    const ende = offen?.gegen ?? offen?.max;
    if (ende) retro([[offen.ext.zeit, 'korrektur'], [ende.zeit, NAME[d]]], NAME[d]); else emit(c.time, NAME[d]);
  }

  function choch(c) {
    const d = s.trend;
    const ext = (s.ext?.broken && s.runExt) || s.ext || lastOf(typOf(d));
    if (protectedSchenkel) {
      // HTF: Das CHoCH-Level steht schon auf 0,382 des Trends (chochLevel), sein Bruch ist der Trendwechsel; kein BOS danach,
      // rückwirkend ab dem Extrem (Philip 01.12.). LTF wartet weiter auf den BOS.
      event('choch', c.time, s.prot.preis, NAME[-d], { ext: pv(ext) });
      beginne(-d, ext.zeit); s.prot = ext; s.ext = { zeit: c.time, preis: d > 0 ? c.low : c.high, broken: true };
      // Auch ohne BOS im neuen Trend zählen seine Gegen-Pivots, das jüngste ab 0,382 (von: Infinity = kein Bruchschenkel);
      // sonst klebt das Level am Trendstart (XAU 4H: HL 19.08. 03:00 statt Uptrend.low 30.06.).
      s.bruch = { von: Infinity, alt: ext, bis: c.time };
      s.runExt = null; track(c);
      s.bosZeit = c.time; s.phase = NAME[-d]; s.choch = null; s.korrs = [];
      event('bos', c.time, c.close, NAME[-d]);
      retro([[ext.zeit, NAME[-d]]], NAME[-d]);
      return;
    }
    s.choch = { zeit: c.time, ext, level: s.prot.preis, leg: null, rueck: null };
    for (const p of seq) {
      if (p.typ === typOf(-d) && p.zeit > ext.zeit && beyond(p.preis, s.prot.preis, -d)
        && (!s.choch.leg || beyond(p.preis, s.choch.leg.preis, -d))) s.choch.leg = p;
    }
    s.phase = 'unbestaetigt';
    event('choch', c.time, s.prot.preis, NAME[-d], { ext: pv(ext) });
    emit(c.time, 'unbestaetigt');
  }

  // Laufendes Extrem seit dem letzten BOS, solange dafür noch kein Pivot feststeht.
  function track(c) {
    if (!s.trend || !s.ext?.broken) return;
    const v = s.trend > 0 ? c.high : c.low;
    if (!s.runExt || beyond(v, s.runExt.preis, s.trend)) s.runExt = { zeit: c.time, preis: v };
  }

  // Jeder BOS setzt ein Protected (marktstruktur.md, Protected High/Low): Wird ein Trendwechsel rückwirkend ab von bestätigt, waren
  // die Schenkel-BOS des neuen Trends seither schon BOS; das letzte Gegen-Pivot vor jedem wird nachgetragen, vor dem neuen Protected.
  // Nur LTF (HTF schützt den Ursprung des Bruchschenkels). XAU 1H: Tiefs 02.11. 09:00 und 03.11. 21:00; nach dem gescheiterten
  // CHoCH 09.11. gilt 03.11. 21:00 statt des Ursprungs 30.10. 20:00.
  function protectedNachtragen(von, dNeu) {
    if (protectedSchenkel || !s.prot) return;
    const z = schenkelBos.filter(b => b.richtung === NAME[dNeu] && b.zeit > von)
      .map(b => seq.filter(p => p.typ === typOf(-dNeu) && p.zeit > von && p.zeit < b.zeit).at(-1))
      .filter(p => p && p.zeit < s.prot.zeit);
    const neu = [...new Map(z.map(p => [p.zeit, p])).values()];
    for (const p of neu) event('protected', p.zeit, p.preis, NAME[dNeu], { nachtrag: true });
    s.prots = [...neu, s.prot];
  }

  // Schenkel-Wende (1H, marktstruktur.md › Interner Schenkel): Der Schluss hinter dem Start eines internen Schenkels in
  // Trendrichtung, der nach dem letzten Swing-BOS gestartet ist, dreht den Swing-Trend nur als BOS-2: Davor muss seit dem
  // Swing-BOS schon ein interner BOS gegen den Trend stehen, ohne internen BOS in Trendrichtung dazwischen. Rückwirkend ab dem
  // alten Extrem (XAU 1H: BOS-1 10.11. 10:00, BOS-2 17:00 unter 4.028,18, Abwärts ab 09.11. 21:00; EUR 1H 20.11. 14:00 ist
  // nur BOS-1, weil der bärische Intern-BOS 11:00 dazwischen liegt).
  function schenkelWende(c, start, weiter = null) {
    const d = s.trend;
    let ext = null;
    for (const k of candles) {
      if (k.time < (s.trendVon ?? -Infinity) || k.time > c.time) continue;
      const v = d > 0 ? k.high : k.low;
      if (!ext || beyond(v, ext.preis, d)) ext = { zeit: k.time, preis: v };
    }
    if (weiter) Object.assign(s, { trend: -d, trendVon: weiter.von, start: weiter.start, vor: weiter.vor }); else beginne(-d, ext.zeit);
    schuetze(lastOf(typOf(d))); s.ext = { ...start, typ: typOf(-d), broken: true }; s.bosZeit = c.time;
    s.runExt = null; track(c);
    s.phase = NAME[-d]; s.choch = null; s.korrs = [];
    protectedNachtragen(weiter ? start.zeit : ext.zeit, -d);
    if (weiter) s.prots = [...weiter.prots, ...s.prots];
    event('bos', c.time, c.close, NAME[-d], { level: pv(start), von: s.trendVon, schenkel: true });
    retro(weiter ? [[start.zeit, 'korrektur'], [ext.zeit, NAME[-d]]] : [[ext.zeit, NAME[-d]]], NAME[-d]);
  }

  // Schluss hinter dem Start des laufenden Trends, während der Ursprung des Trends davor hält: Der laufende war nur dessen Korrektur,
  // der alte läuft ab seinem eigenen Start weiter (marktstruktur.md, Trendwechsel). Ist der Ursprung schon gebrochen, dreht erst CHoCH + BOS.
  function nurKorrektur(c) {
    const d = s.trend, v = s.vor;
    if (protectedSchenkel || s.konsol || !d || !beyond(c.close, s.start, -d)) return false;
    if (v?.d !== -d || candles.some(k => k.time > v.von && k.time <= c.time && beyond(k.close, v.start, d))) return false;
    const start = { zeit: s.trendVon, preis: s.start };
    if (s.phase !== 'unbestaetigt' && s.prot && beyond(c.close, s.prot.preis, -d)) choch(c);
    legClose(c); // sonst fehlt der BOS dieser Kerze beim Nachtragen der Protecteds
    schenkelWende(c, start, v);
    return true;
  }

  function onClose(c) {
    const x = c.close;
    track(c);
    for (; internerSchenkel && li < internLegs.length && internLegs[li].knownAt <= T; li++) legs[DIR[internLegs[li].richtung]] = { ...internLegs[li], gebrochen: null };
    for (const b of [1, -1]) if (legs[b] && legs[b].gebrochen == null && beyond(x, legs[b].start.preis, -b)) legs[b].gebrochen = c.time;
    const neu = [];
    for (; bi < internBos.length && internBos[bi].knownAt <= T; bi++) {
      const e = internBos[bi], r = DIR[e.richtung];
      for (let i = gegen.length - 1; i >= 0; i--) if (gegen[i].dir === -r) gegen.splice(i, 1);
      neu.push({ zeit: e.zeit, dir: r, level: e.level });
    }
    for (const b of [1, -1]) if (legs[b] && legs[b].gebrochen === c.time) neu.push({ zeit: c.time, dir: -b, level: legs[b].start, leg: legs[b] });
    // Derselbe Level zählt einmal (EUR 20.11. 14:00: internes Hoch = Schenkel-Start 1,09896).
    for (const e of neu) if (!gegen.some(g => g.dir === e.dir && (ZWEI_BOS_JE_LEVEL ? g.level.preis === e.level.preis : g.zeit === e.zeit))) gegen.push(e);
    if (nurKorrektur(c)) return;
    if (s.bruch && s.trend && s.phase !== 'unbestaetigt' && chochLevel(c)) emit(c.time, s.phase);
    // Schluss hinter dem Gegen-Pivot einer Korrektur: sie war nicht zu Ende und läuft rückwirkend ab ihrem
    // Extrem weiter; ältere überbotene Korrekturen schlucken die jüngeren. Ein Docht allein ist ein Sweep
    // (XAU 4H: 11.02. 11:00 über das Hoch 04.02. 07:00 zählt nicht, Schluss 20.02. 19:00 darüber schon).
    if (s.trend && !s.konsol && s.phase !== 'unbestaetigt') {
      const i = s.korrs.findIndex(z => z.gegen && beyond(x, (z.bruch ?? z.gegen).preis, -s.trend));
      if (i >= 0) {
        const z = s.korrs[i];
        s.korrs.length = i + 1;
        Object.assign(z, { alt: z.gegen, bruch: null, gegen: null, max: { zeit: z.gegen.zeit, preis: z.gegen.preis }, zu: false });
        s.phase = 'korrektur';
        retro([[z.ext.zeit, 'korrektur']], NAME[s.trend]);
      }
    }
    const k = s.korrs.at(-1);
    if (k && !k.gegen && c.time > k.ext.zeit) {
      const v = s.trend > 0 ? c.low : c.high;
      if (!k.max || beyond(v, k.max.preis, -s.trend)) k.max = { zeit: c.time, preis: v };
    }
    abschluss(k, x, c.time);
    if (s.konsol) {
      const b = x > s.konsol.hi ? 1 : x < s.konsol.lo ? -1 : 0;
      if (!b) return;
      // Rückwirkend endet die Konsolidierung am letzten Pivot darin, aus dem der Ausbruch startet.
      const start = lastOf(typOf(-b));
      konsolIntervals.push({ von: s.konsol.von, bis: start && start.zeit > s.konsol.von ? start.zeit : c.time });
      s.konsol = null;
      if (!s.trend) {
        beginne(b, start ? start.zeit : c.time); schuetze(lastOf(typOf(-b))); s.ext = { ...(lastOf(typOf(b)) ?? {}), broken: true }; s.bosZeit = c.time;
        s.phase = NAME[b]; event('bos', c.time, x, NAME[b]); emit(c.time, NAME[b]);
      } else if (b === s.trend) {
        if (s.ext && !s.ext.broken && beyond(x, s.ext.preis, b)) bos(c, b);
        else { s.phase = NAME[b]; emit(c.time, NAME[b]); }
      } else if (s.prot && beyond(x, s.prot.preis, b)) choch(c);
      else { s.phase = 'korrektur'; emit(c.time, 'korrektur'); }
      return;
    }

    if (!s.trend) {
      const h = lastOf('high'), l = lastOf('low');
      if (!h || !l) return;
      const b = x > h.preis ? 1 : x < l.preis ? -1 : 0;
      if (!b) return;
      // Start: Ursprung ist das extremste Gegen-Pivot davor.
      const origin = seq.filter(p => p.typ === typOf(-b)).reduce((a, p) => (beyond(a.preis, p.preis, b) ? p : a));
      beginne(b, origin.zeit);
      schuetze(lastOf(typOf(-b))); s.ext = { ...(b > 0 ? h : l), broken: true }; s.phase = NAME[b]; s.bosZeit = c.time;
      event('bos', c.time, x, NAME[b], { level: pv(b > 0 ? h : l), von: s.trendVon });
      retro([[origin.zeit, NAME[b]]], NAME[b]);
      return;
    }

    const d = s.trend;
    if (s.phase === 'unbestaetigt') {
      const ch = s.choch;
      if (ch.leg && beyond(x, ch.leg.preis, -d)) {
        // BOS hinter dem Extrem des CHoCH-Schenkels: Wechsel bestätigt, rückwirkend ab dem alten Extrem.
        // HTF schützt den Wendepunkt selbst (Ursprung des neuen Trends), wie beim Start; LTF das letzte Pivot davor.
        // XAU 4H Wende 12.08.: Tief 30.06. 03:00 statt 11.08. 07:00.
        beginne(-d, ch.ext.zeit); schuetze(protectedSchenkel ? ch.ext : ch.rueck ?? lastOf(typOf(d))); s.ext = { ...ch.leg, broken: true }; s.bosZeit = c.time;
        s.phase = NAME[-d]; s.choch = null; s.korrs = [];
        protectedNachtragen(s.trendVon, -d);
        event('bos', c.time, x, NAME[-d], { level: pv(ch.leg), von: s.trendVon });
        retro([[ch.ext.zeit, NAME[-d]]], NAME[-d]);
      // HTF: Das Protected ist der Ursprung des Trends; liegt der Kurs darunter, ist der Trend ganz zurückgelaufen.
      // Ein Bruch des Rücklauf-Pivots macht daraus keine Korrektur mehr, nur ein Schluss hinter dem alten Extrem
      // (XAU 4H: CHoCH 22.10. unter 07.10., Rücklauf 27.10. darüber, BOS 30.10. unter das Schenkel-Tief 23.10.).
      } else if ((!protectedSchenkel && ch.rueck && beyond(x, ch.rueck.preis, d)) || beyond(x, ch.ext.preis, d)) {
        // Rücklauf-Pivot bricht statt des Extrems: der Gegenschenkel war eine Korrektur, keine Fake-Phase.
        // Protected wird ein Pivot nur durch einen BOS (marktstruktur.md, Protected High/Low; Philip: „deswegen ist das 22:05
        // kein CHOCH“): Das Schenkel-Extrem wird keins. Es gilt wieder das jüngste ältere Protected dieses Trends, das noch kein
        // Schluss gebrochen hat (EUR M5 19.11.: nach dem CHoCH 13:00 steht das Tief 09:40 weiter). Das älteste ist der Ursprung,
        // geschützt vom BOS, der den Trend bestätigt hat; sonst bliebe ein Trend mit nur einem Protected ohne CHoCH (XAU 1H 02.10.).
        const legZeit = ch.leg ? ch.leg.zeit : c.time;
        const heil = p => p.typ === typOf(-d) && p.zeit >= (s.trendVon ?? -Infinity)
          && !candles.some(k => k.time > p.zeit && k.time <= c.time && beyond(k.close, p.preis, -d));
        // Ursprung kann ein laufendes Extrem ohne Pivot sein (runExt), deshalb aus der Kerze.
        const k0 = candles.find(k => k.time === s.trendVon);
        const ursprung = k0 && !s.prots.some(p => p.zeit === k0.time) ? [{ typ: typOf(-d), zeit: k0.time, preis: d > 0 ? k0.low : k0.high }] : [];
        s.prots = [...ursprung, ...s.prots].filter(heil);
        // Hat ein Schluss sogar den Ursprung gebrochen, ist kein Protected übrig: dann wie bisher das Schenkel-Extrem (XAU 1H 05.10.).
        s.prot = s.prots.at(-1) ?? ch.leg ?? null;
        if (!s.prots.length && s.prot) s.prots = [s.prot]; s.phase = NAME[d]; s.choch = null;
        // Der gescheiterte Gegenschenkel ist die Korrektur vom Extrem bis zum Schenkel-Extrem; ein späteres,
        // weiter reichendes Gegen-Pivot verlängert sie (korrekturPivot).
        s.korrs = ch.leg ? [{ ext: ch.ext, gegen: ch.leg, max: null, zu: false }] : [];
        retro([[ch.ext.zeit, 'korrektur'], [legZeit, NAME[d]]], NAME[d]);
        if (s.ext && !s.ext.broken && beyond(x, s.ext.preis, d)) bos(c, d);
      }
      return;
    }

    const g = gegen.filter(e => e.dir === -d && e.zeit > s.bosZeit && (!e.leg || e.leg.start.zeit > s.bosZeit));
    const bruch = g.find(e => e.leg && e.zeit === c.time);
    if (bruch && g.length >= 2) return schenkelWende(c, bruch.level);
    if (s.prot && beyond(x, s.prot.preis, -d)) return choch(c);
    if (s.ext && !s.ext.broken && beyond(x, s.ext.preis, d)) return bos(c, d);
    // LQ-Sweep: Docht hinter dem letzten Pivot, Schluss davor. Ereignis, keine Phase.
    const h = lastOf('high'), l = lastOf('low');
    // Je Pivot nur der erste Sweep, sonst meldet jede weitere Docht-Kerze dasselbe Ereignis.
    for (const [p, hit, r] of [[h, h && c.high > h.preis && x <= h.preis, 'down'], [l, l && c.low < l.preis && x >= l.preis, 'up']]) {
      if (hit && !swept.has(p)) { swept.add(p); event('sweep', c.time, p.preis, r); }
    }
  }

  let qi = 0;
  for (const c of candles) {
    T = c.time + sec;
    while (qi < queue.length && queue[qi].knownAt <= T) addPivot(queue[qi++]);
    onClose(c);
    legClose(c);
  }
  return { tf, sec, candles, atr, pivots, segments: records, events, schenkelBos, innen: { segments: intern.segments, bos: intern.bos } };
}

// Phase einer Ebene allein (ohne Kind-Ebene): der zuletzt geschriebene bekannte Eintrag, der t abdeckt.
// Zuletzt geschrieben statt größtes von: gleichzeitige Einträge (gleiches knownAt) sollen sich in
// Schreibreihenfolge überlagern, sonst verdeckte ein Protected-Update eine rückwirkende Konsolidierung.
export function ownPhaseAt(level, t, asOf = Infinity) {
  const r = level.segments;
  let best = null;
  for (let i = r.length - 1; i >= 0 && !best; i--) if (r[i].knownAt <= asOf && r[i].von <= t) best = r[i];
  if (!best) return { phase: null, richtung: null, status: null, quelle: level.tf, protected: null };
  return { phase: best.phase, richtung: best.richtung, status: best.status, quelle: level.tf, protected: best.protected, choch: best.choch, von: best.von, trendVon: best.trendVon };
}
