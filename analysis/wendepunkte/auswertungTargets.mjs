// Target-Auswertung zur Wendepunkt-Messung, drei Fragen (Brief vom 04.12.):
//  1. Stimmen Philips Wahrscheinlichkeitsregeln? Je Stand: welches Str-2.0-Target (Long/Short) zuerst erreicht wird, nach Einstufung.
//  2. Welcher Target-Typ wird angelaufen? Je Stand und Richtung: welche Kandidaten (Pivot, Trend-Extrem, OB-Kanten, Fib) vor dem
//     Gegen-Target erreicht werden und an welchem die Bewegung endet.
//  3. Endboss: an jeder M5-Wende aus M5- und HTF-Stand vorhersagen, ob das M5-Long- oder -Short-Target zuerst kommt; Regeln aus H1 2026
//     gebaut, an H2 2026 und am jeweils anderen Asset geprüft.
// Erreicht = Docht auf M5, gemessen ab dem Stand bis zum Treffer (nie bis Tagesende), höchstens 14 Tage; gleiche M5-Kerze = „beide“.
//   node analysis/wendepunkte/auswertungTargets.mjs [range]   → analysis/wendepunkte/ergebnis[-range]-targets.json (+ artifact/)
// Mit "range": Endboss auf den Wenden der Range-ZigZag; Messung 1 und 2 hängen nicht an der Wende-Definition.
import fs from 'node:fs';

const HIER = 'analysis/wendepunkte', TGT = 'local-data/wendepunkte/targets', X = process.argv[2] === 'range' ? '-range' : '', ROH = `local-data/wendepunkte/roh${X}`;
const MAX = 14 * 86400, HALB = Date.parse('2026-07-01T00:00Z') / 1000;
const lies = (dir, tf) => fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.includes(`-${tf}-`))
  .flatMap(f => fs.readFileSync(`${dir}/${f}`, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse)) : [];

// Erst-Treffer in O(log n): Sparse-Tables über High/Low der M5-Kerzen, Blöcke überspringen, die den Preis nicht erreichen.
function index(inst) {
  const k = JSON.parse(fs.readFileSync(`local-data/wendepunkte/${inst}-5m.json`));
  const time = k.map(c => c[0]), hi = [k.map(c => c[2])], lo = [k.map(c => c[3])];
  for (let j = 1; 1 << j <= k.length; j++) {
    const h = 1 << (j - 1), n = k.length - (1 << j) + 1;
    hi.push(Array.from({ length: n }, (_, i) => Math.max(hi[j - 1][i], hi[j - 1][i + h])));
    lo.push(Array.from({ length: n }, (_, i) => Math.min(lo[j - 1][i], lo[j - 1][i + h])));
  }
  const ab = t => { let a = 0, b = time.length; while (a < b) { const m = (a + b) >> 1; if (time[m] < t) a = m + 1; else b = m; } return a; };
  // Zeit der ersten M5-Kerze ab t, die preis erreicht (d=+1: High ≥ preis), sonst null (auch nach MAX).
  const treffer = (t, preis, d) => {
    let pos = ab(t);
    for (let j = hi.length - 1; j >= 0; j--) {
      const tab = d > 0 ? hi[j] : lo[j];
      if (pos < tab.length && (d > 0 ? tab[pos] < preis : tab[pos] > preis)) pos += 1 << j;
    }
    return pos < time.length && time[pos] - t <= MAX ? time[pos] : null;
  };
  // Extrem in Richtung d von t bis vor bis (exklusiv).
  const extrem = (t, bis, d) => {
    let x = d > 0 ? -Infinity : Infinity;
    for (let i = ab(t); i < time.length && time[i] < bis; i++) x = d > 0 ? Math.max(x, k[i][2]) : Math.min(x, k[i][3]);
    return x;
  };
  const close = t => k[ab(t) - 1]?.[4];
  return { treffer, extrem, close };
}
const IDX = { GBPUSD: index('GBPUSD'), EURUSD: index('EURUSD') };

const q = (a, n) => (n ? Math.round(a / n * 1000) / 10 : null);
const gruppe = (xs, f) => xs.reduce((m, x) => ((m[f(x)] ??= []).push(x), m), {});
const klein = n => n < 30;

// Wer zuerst: 'long' | 'short' | 'beide' | 'offen'.
function zuerst(inst, t, long, short) {
  const I = IDX[inst], tl = I.treffer(t, long, 1), ts = I.treffer(t, short, -1);
  return tl == null && ts == null ? 'offen' : ts == null || (tl != null && tl < ts) ? 'long' : tl == null || ts < tl ? 'short' : 'beide';
}
const bilanz = xs => {
  const fest = xs.filter(x => x.erg === 'long' || x.erg === 'short');
  return { n: xs.length, entschieden: fest.length, long: q(fest.filter(x => x.erg === 'long').length, fest.length), klein: klein(fest.length) };
};

// ── 1. Wahrscheinlichkeitsregeln ──────────────────────────────────────────────────────────────────────────────────────────────
// Ein Stand je Lage: gleiche Targets und Einstufung hintereinander zählen einmal (sonst zählte eine 4H-Lage über Tage dutzendfach).
function regeln(tf) {
  const st = lies(TGT, tf).filter(s => s.long && s.short).sort((a, b) => a.inst.localeCompare(b.inst) || a.t - b.t);
  const lagen = [];
  for (const s of st) {
    const key = `${s.long.preis}|${s.short.preis}|${s.long.w}|${s.short.w}`, v = lagen.at(-1);
    if (v && v.inst === s.inst && v.key === key) continue;
    const erg = zuerst(s.inst, s.t, s.long.preis, s.short.preis);
    const naeher = Math.abs(s.long.preis - s.kurs) < Math.abs(s.short.preis - s.kurs) ? 'long' : 'short';
    const wahr = s.long.w === 'wahrscheinlich' ? 'long' : s.short.w === 'wahrscheinlich' ? 'short' : null;
    lagen.push({ ...s, key, erg, naeher, wahr, abstandsVerh: Math.abs(s.long.preis - s.kurs) / Math.abs(s.short.preis - s.kurs) });
  }
  const fest = lagen.filter(x => x.erg === 'long' || x.erg === 'short');
  // Trefferquote einer Vorhersage f (gibt 'long'|'short'|null) auf den entschiedenen Lagen.
  const quote = (xs, f) => { const m = xs.filter(x => f(x)); return { n: m.length, treffer: q(m.filter(x => f(x) === x.erg).length, m.length), klein: klein(m.length) }; };
  const nachMerkmal = (name, f) => ({ name, werte: Object.entries(gruppe(fest.filter(x => x.wahr), f)).map(([wert, xs]) => ({
    wert, wahrscheinlich: quote(xs, x => x.wahr), naeher: quote(xs, x => x.naeher) })).sort((a, b) => b.wahrscheinlich.n - a.wahrscheinlich.n) });
  return {
    tf, lagen: lagen.length, entschieden: fest.length,
    basis: { wahrscheinlich: quote(fest, x => x.wahr), naeher: quote(fest, x => x.naeher),
      // Fairer Vergleich: nur Lagen, in denen das wahrscheinliche Target das fernere ist.
      wahrscheinlichFerner: quote(fest.filter(x => x.wahr && x.wahr !== x.naeher), x => x.wahr),
      neutral: bilanz(lagen.filter(x => !x.wahr)), ersatz: quote(fest.filter(x => x.long.ersatz || x.short.ersatz), x => (x.long.ersatz ? 'short' : 'long')) },
    merkmale: [
      nachMerkmal('Phase', x => x.phase),
      nachMerkmal('Kraftquelle (abgeleitet)', x => (x.poiGold ? 'Gegen-POI gold' : '') + (x.trendPoiGold ? ' Trend-POI gold' : '') + (x.sweep ? ' Sweep' : '') + (x.retest ? ' Retest' : '') || 'LS/sonst'),
      nachMerkmal('wahrscheinlich = Trendseite', x => ((x.trend === 'up') === (x.wahr === 'long') ? 'mit Trend' : 'gegen Trend')),
      nachMerkmal('Abstand wahrsch./anderes', x => { const r = x.wahr === 'long' ? x.abstandsVerh : 1 / x.abstandsVerh; return r < 0.5 ? '< 0,5×' : r < 1 ? '0,5–1×' : r < 2 ? '1–2×' : '≥ 2×'; }),
    ],
    nachAbstand: Object.entries(gruppe(fest, x => { const r = Math.min(x.abstandsVerh, 1 / x.abstandsVerh); return r < 0.33 ? 'eins < 1/3 des anderen' : r < 0.67 ? '1/3–2/3' : 'ähnlich (> 2/3)'; }))
      .map(([wert, xs]) => ({ wert, naeher: quote(xs, x => x.naeher) })),
  };
}

// ── 2. Kandidaten-Typen ───────────────────────────────────────────────────────────────────────────────────────────────────────
function kandidaten(tf) {
  const st = lies(TGT, tf);
  const zeilen = [];
  for (const s of st) for (const [d, kand, gegen] of [[1, s.kandLong, s.short], [-1, s.kandShort, s.long]]) {
    if (!kand.length) continue;
    const I = IDX[s.inst];
    // Bewegung endet, wenn das Str-2.0-Target der Gegenrichtung erreicht ist; ohne Gegen-Target nach 14 Tagen.
    const ende = (gegen && I.treffer(s.t, gegen.preis, -d)) ?? s.t + MAX;
    const ext = I.extrem(s.t, ende, d);
    const sortiert = [...kand].sort((a, b) => (a.preis - b.preis) * d);
    const erreicht = sortiert.filter(k => (ext - k.preis) * d >= 0);
    const letzter = erreicht.at(-1)?.typ ?? 'keiner';
    const mitTrend = (s.trend === 'up') === (d > 0);
    for (const k of sortiert) zeilen.push({ tf, typ: k.typ, rang: sortiert.indexOf(k) + 1, erreicht: (ext - k.preis) * d >= 0, endetHier: k.typ === letzter,
      phase: s.phase, mitTrend, inst: s.inst, t: s.t });
    zeilen.push({ tf, typ: '(Bewegung endet vor allen)', endetHier: letzter === 'keiner', erreicht: null, phase: s.phase, mitTrend, inst: s.inst, t: s.t, rang: 0 });
  }
  const tabelle = (xs) => Object.entries(gruppe(xs, x => x.typ)).map(([typ, v]) => {
    const echt = v.filter(x => x.erreicht !== null);
    return { typ, n: v.length, erreicht: q(echt.filter(x => x.erreicht).length, echt.length), endetHier: q(v.filter(x => x.endetHier).length, v.length),
      rangMedian: echt.length ? echt.map(x => x.rang).sort((a, b) => a - b)[echt.length >> 1] : null, klein: klein(v.length) };
  }).sort((a, b) => b.n - a.n);
  const richtungen = zeilen.filter(x => x.typ === '(Bewegung endet vor allen)').length;
  return { tf, richtungen, alle: tabelle(zeilen),
    nachLage: Object.fromEntries(Object.entries(gruppe(zeilen, x => `${x.phase.startsWith('Korrektur') ? 'Korrektur' : 'Trend'} · ${x.mitTrend ? 'Richtung mit Trend' : 'Richtung gegen Trend'}`)).map(([k, v]) => [k, tabelle(v)])) };
}

// ── 3. Endboss ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const DIR = { up: 1, down: -1 };
const lage = (h, seite) => !h?.richtung ? 'ohne' : `${h.phase === 'korrektur' ? 'Korr' : h.phase === 'unbestaetigt' ? 'unbest' : 'Trend'} ${h.richtung === 'up' ? '↑' : '↓'}`;
function endboss() {
  // Range-Wenden: Stand zum Erkennungszeitpunkt (bekannt), weil die Wende-Kerze dort Tage zurückliegt.
  const stand = w => w.bekannt ? { p: { ...w.phaseBekannt, targetLong: w.bekannt.targetLong, targetShort: w.bekannt.targetShort }, htf: w.bekannt.htf } : { p: w.phaseWende, htf: w.htf };
  const ws = lies(ROH, 'M5').filter(w => stand(w).p.targetLong && stand(w).p.targetShort);
  const fälle = ws.map(w => {
    // Ab Bestätigung messen: zwischen Pivot-Kerze und knownAt kann der Kurs das Extrem per Fractal-Definition nicht unterschreiten (Vorgriff).
    const { p, htf } = stand(w), h4 = htf['4H'], h1 = htf['1H'], t = w.knownAt, kurs = IDX[w.inst].close(t);
    if (!(p.targetLong.preis > kurs && p.targetShort.preis < kurs)) return null;
    const naeher = Math.abs(p.targetLong.preis - kurs) < Math.abs(p.targetShort.preis - kurs) ? 'long' : 'short';
    const m = {
      'M5 Wende-Seite': w.seite, 'M5 Phase': lage(p), 'M5 wahrscheinlich': p.targetLong.w === 'wahrscheinlich' ? 'long' : p.targetShort.w === 'wahrscheinlich' ? 'short' : 'neutral',
      '1H Phase': lage(h1), '4H Phase': lage(h4), '1H Kraft': h1.kraft ?? 'keine', '4H Kraft': h4.kraft ?? 'keine',
      '1H am POI': h1.amPoi ? 'Gegen-POI' : h1.amTrendPoi ? 'Trend-POI' : 'nein', '4H am POI': h4.amPoi ? 'Gegen-POI' : h4.amTrendPoi ? 'Trend-POI' : 'nein',
      '4H Major LS': (l => l ? (l.typ === 'low' ? 'Low gesweept' : 'High gesweept') : 'nein')(h4.lsJung.find(l => l.stufe === 'major')),
      '1H Major LS': (l => l ? (l.typ === 'low' ? 'Low gesweept' : 'High gesweept') : 'nein')(h1.lsJung.find(l => l.stufe === 'major')),
      // Geprüfte Hypothese aus der ersten Endboss-Runde: M5 läuft gegen die 1H-Trendrichtung (welche Seite gewinnt?).
      'M5 zu 1H': !p.richtung || !h1.richtung ? 'ohne' : `M5 ${p.phase === 'korrektur' ? 'Korr' : p.phase === 'unbestaetigt' ? 'unbest' : 'Trend'} ${p.richtung === h1.richtung ? 'mit' : 'gegen'} 1H ${h1.richtung === 'up' ? '↑' : '↓'}`,
      'M5 näheres Target': naeher, 'OB an Wende': w.ob.length ? (w.ob.some(o => o.frisch) ? 'frisch' : 'berührt') : 'nein',
      'Sweep an Wende': w.sweep.length ? (w.sweep.some(s => s.stufe === 'major') ? 'major' : 'ja') : 'nein',
    };
    const anteil = (p.targetLong.preis - kurs) / (p.targetLong.preis - p.targetShort.preis); // 0 = Long-Target am Kurs, 1 = Short-Target am Kurs
    return { inst: w.inst, zeit: w.zeit, b: w.berlin, seite: w.seite, m, naeher, anteil, erg: zuerst(w.inst, t, p.targetLong.preis, p.targetShort.preis) };
  }).filter(x => x && (x.erg === 'long' || x.erg === 'short'));
  const longQ = xs => q(xs.filter(x => x.erg === 'long').length, xs.length);
  const namen = Object.keys(fälle[0]?.m ?? {});
  // Regeln aus einem Teil (in-sample) bauen: Kombinationen aus 1–3 Merkmalen, Vorhersage = Mehrheit, wenn ≥ 60 % und n ≥ 60.
  const kombis = [];
  for (let i = 0; i < namen.length; i++) {
    kombis.push([namen[i]]);
    for (let j = i + 1; j < namen.length; j++) {
      kombis.push([namen[i], namen[j]]);
      for (let k = j + 1; k < namen.length; k++) kombis.push([namen[i], namen[j], namen[k]]);
    }
  }
  const schluessel = (x, ks) => ks.map(n => `${n}: ${x.m[n]}`).join(' · ');
  // Abstands-Baseline: Long-Quote je Zehntel des Abstandsverhältnisses, nur aus dem in-sample-Teil gelernt. Eine Regel zählt erst, wenn sie
  // diese Erwartung out-of-sample schlägt; sonst sagt sie nur „das nähere Target kommt zuerst“ in anderen Worten.
  const fach = x => Math.min(9, Math.max(0, Math.floor(x.anteil * 10)));
  function pruefe(ins, oos, label) {
    const pl = Array.from({ length: 10 }, (_, i) => (g => g.length ? g.filter(x => x.erg === 'long').length / g.length : 0.5)(ins.filter(x => fach(x) === i)));
    const erw = (xs, seite) => xs.length ? Math.round(xs.reduce((a, x) => a + (seite === 'long' ? pl[fach(x)] : 1 - pl[fach(x)]), 0) / xs.length * 1000) / 10 : null;
    const abstandOos = q(oos.filter(x => (pl[fach(x)] >= 0.5 ? 'long' : 'short') === x.erg).length, oos.length);
    const regeln = [];
    for (const ks of kombis) for (const [wert, xs] of Object.entries(gruppe(ins, x => schluessel(x, ks)))) {
      if (xs.length < 60) continue;
      const l = longQ(xs);
      if (l < 60 && l > 40) continue;
      const seite = l >= 60 ? 'long' : 'short', treffIn = seite === 'long' ? l : 100 - l;
      const o = oos.filter(x => schluessel(x, ks) === wert), lo = longQ(o);
      regeln.push({ regel: wert, seite, nIn: xs.length, trefferIn: treffIn, nOos: o.length, trefferOos: o.length ? (seite === 'long' ? lo : 100 - lo) : null,
        naeherIn: q(xs.filter(x => x.naeher === seite).length, xs.length), erwIn: erw(xs, seite), erwOos: erw(o, seite) });
      const r = regeln.at(-1); r.liftIn = Math.round((r.trefferIn - r.erwIn) * 10) / 10; r.liftOos = r.nOos ? Math.round((r.trefferOos - r.erwOos) * 10) / 10 : null;
    }
    // Überanpassung: wie viele der in-sample-Regeln halten out-of-sample ≥ 55 % bei n ≥ 30.
    const geprueft = regeln.filter(r => r.nOos >= 30);
    return { label, nIn: ins.length, nOos: oos.length, regelnIn: regeln.length, geprueft: geprueft.length,
      halten: geprueft.filter(r => r.trefferOos >= 55).length, mittelIn: geprueft.length ? Math.round(geprueft.reduce((a, r) => a + r.trefferIn, 0) / geprueft.length * 10) / 10 : null,
      mittelOos: geprueft.length ? Math.round(geprueft.reduce((a, r) => a + r.trefferOos, 0) / geprueft.length * 10) / 10 : null,
      beste: geprueft.filter(r => r.trefferOos >= 55).sort((a, b) => b.trefferOos - a.trefferOos || b.nOos - a.nOos).slice(0, 40),
      abstandOos, mitLiftIn: geprueft.filter(r => r.liftIn >= 5).length,
      liftHaelt: geprueft.filter(r => r.liftIn >= 5 && r.liftOos >= 5).length,
      mittelLiftIn: (g => g.length ? Math.round(g.reduce((a, r) => a + r.liftIn, 0) / g.length * 10) / 10 : null)(geprueft.filter(r => r.liftIn >= 5)),
      mittelLiftOos: (g => g.length ? Math.round(g.reduce((a, r) => a + r.liftOos, 0) / g.length * 10) / 10 : null)(geprueft.filter(r => r.liftIn >= 5)),
      besteLift: geprueft.filter(r => r.liftIn >= 5 && r.liftOos >= 5).sort((a, b) => b.liftOos * Math.sqrt(b.nOos) - a.liftOos * Math.sqrt(a.nOos)).slice(0, 40) };
  }
  const baseline = xs => ({ n: xs.length, long: longQ(xs), naeher: q(xs.filter(x => x.naeher === x.erg).length, xs.length),
    wendeSeite: q(xs.filter(x => x.seite === x.erg).length, xs.length),
    wahrscheinlich: (m => ({ n: m.length, treffer: q(m.filter(x => x.m['M5 wahrscheinlich'] === x.erg).length, m.length) }))(xs.filter(x => x.m['M5 wahrscheinlich'] !== 'neutral')) });
  return {
    n: fälle.length, basis: baseline(fälle),
    zeit: pruefe(fälle.filter(x => x.zeit < HALB), fälle.filter(x => x.zeit >= HALB), 'gebaut H1 2026 → geprüft H2 2026'),
    asset: pruefe(fälle.filter(x => x.inst === 'GBPUSD'), fälle.filter(x => x.inst === 'EURUSD'), 'gebaut GBPUSD → geprüft EURUSD'),
    // erwLong: Long-Quote, die allein das Abstandsverhältnis erwarten ließe (über alle Fälle gelernt, beschreibend, kein OOS).
    einzel: (pl => namen.map(n => ({ name: n, werte: Object.entries(gruppe(fälle, x => x.m[n])).map(([wert, xs]) => ({ wert, n: xs.length, long: longQ(xs),
      erwLong: Math.round(xs.reduce((a, x) => a + pl[fach(x)], 0) / xs.length * 1000) / 10,
      naeher: q(xs.filter(x => x.naeher === x.erg).length, xs.length), longH1: longQ(xs.filter(x => x.zeit < HALB)), longH2: longQ(xs.filter(x => x.zeit >= HALB)),
      longGbp: longQ(xs.filter(x => x.inst === 'GBPUSD')), longEur: longQ(xs.filter(x => x.inst === 'EURUSD')), klein: klein(xs.length) })).sort((a, b) => b.n - a.n) })))(
      Array.from({ length: 10 }, (_, i) => (g => g.length ? g.filter(x => x.erg === 'long').length / g.length : 0.5)(fälle.filter(x => fach(x) === i)))),
  };
}

const erg = { regeln: ['4H', '1H', 'M5'].map(regeln), kandidaten: ['4H', '1H', 'M5'].map(kandidaten), endboss: endboss() };
fs.writeFileSync(`${HIER}/ergebnis${X}-targets.json`, JSON.stringify(erg, null, 1));
fs.writeFileSync(`${HIER}/artifact/ergebnis${X}-targets.json`, JSON.stringify(erg));
for (const r of erg.regeln) console.log('Regeln', r.tf, r.lagen, JSON.stringify(r.basis));
console.log('Endboss', erg.endboss.n, JSON.stringify(erg.endboss.basis));
for (const k of ['zeit', 'asset']) { const z = erg.endboss[k]; console.log(z.label, { abstandOos: z.abstandOos, geprueft: z.geprueft, mitLiftIn: z.mitLiftIn, liftHaelt: z.liftHaelt, mittelLiftIn: z.mittelLiftIn, mittelLiftOos: z.mittelLiftOos }); }
