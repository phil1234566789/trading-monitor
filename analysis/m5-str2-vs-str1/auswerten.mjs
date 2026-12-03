// Auswertung von .debug/m5-str2-vs-str1/roh.json (messen.mjs): Übereinstimmung je Merkmal und die ersten Abweichungen.
// Aufruf: node analysis/m5-str2-vs-str1/auswerten.mjs > analysis/m5-str2-vs-str1/ergebnis.json
import fs from 'node:fs';

const roh = JSON.parse(fs.readFileSync(new URL('../../.debug/m5-str2-vs-str1/roh.json', import.meta.url)));
// Berlin ohne Intl-Abhängigkeit vom Rechner: CET/CEST über die EU-Regel (letzter Sonntag März/Oktober, 01:00 UTC).
const lastSun = (y, m) => { const d = new Date(Date.UTC(y, m + 1, 0, 1)); d.setUTCDate(d.getUTCDate() - d.getUTCDay()); return d.getTime() / 1000; };
const berlin = s => { const y = new Date(s * 1000).getUTCFullYear(); const o = s >= lastSun(y, 2) && s < lastSun(y, 9) ? 7200 : 3600;
  return new Date((s + o) * 1000).toISOString().slice(0, 16).replace('T', ' '); };
const GEGEN = { up: 'down', down: 'up' };
// Angezeigte Richtung Str 2.0: Korrektur und unbestätigter CHoCH laufen gegen die Trendrichtung, Konsolidierung hat keine.
const s2eff = s => (s.phase === 'up' || s.phase === 'down' ? s.phase : s.phase === 'korrektur' || s.phase === 'unbestaetigt' ? GEGEN[s.richtung] : null);
const gleichP = (a, b) => (a?.zeit ?? null) === (b?.zeit ?? null) && (a?.preis ?? null) === (b?.preis ?? null);
const quote = (n, d) => (d ? Math.round(1000 * n / d) / 10 : null);

const out = [];
for (const L of roh.laeufe) {
  const rows = L.zeilen.filter(z => z.s1);
  const m = {
    hauptrichtung: z => z.s2.richtung === z.s1.outer,
    angezeigteRichtung: z => s2eff(z.s2) === z.s1.inner,
    protected: z => gleichP(z.s2.prot, z.s1.protInner ?? z.s1.protOuter),
    protectedIrgendeineEbene: z => gleichP(z.s2.prot, z.s1.protOuter) || gleichP(z.s2.prot, z.s1.protInner),
  };
  const quoten = Object.fromEntries(Object.entries(m).map(([k, f]) => [k, quote(rows.filter(f).length, rows.length)]));

  // Ereignisse: Treffer bei gleicher Richtung, knownAt höchstens 30 min auseinander, gleiches Level, wo beide eins haben.
  const match = (as, bs, mitLevel) => as.filter(a => bs.some(b => b.richtung === a.richtung && Math.abs(b.knownAt - a.knownAt) <= 1800
    && (!mitLevel || a.preis === b.preis))).length;
  const s2choch = L.ev2.filter(e => e.typ === 'choch'), s2bos = L.ev2.filter(e => e.typ === 'bos');
  const ev = (name, a, b, lvl) => ({ name, n2: a.length, n1: b.length, str2InStr1: quote(match(a, b, lvl), a.length), str1InStr2: quote(match(b, a, lvl), b.length) });
  const events = [
    ev('CHoCH (Name gleich): Str2 choch ↔ Str1 CHoCH-Label', s2choch, L.ev1.choch, true),
    ev('BOS (Name gleich): Str2 bos ↔ Str1 BOS-Label', s2bos, L.ev1.bos, false),
    ev('Schluss hinter Protected (Bedeutung gleich): Str2 choch ↔ Str1 BOS-Label', s2choch, L.ev1.bos, true),
  ];
  const key = p => `${p.t}|${p.typ}`;
  const setOf = a => new Set(a.map(key));
  const S2 = setOf(L.pivots.s2), P2 = setOf(L.pivots.s1p2), P5 = setOf(L.pivots.s1p5);
  const anteil = (a, B) => quote([...a].filter(k => B.has(k)).length, a.size);
  const pivots = { n: { str2: S2.size, str1P2: P2.size, str1P5: P5.size },
    str2InStr1P2: anteil(S2, P2), str1P2InStr2: anteil(P2, S2), str1P5InStr2: anteil(P5, S2) };
  const nurStr1P2 = L.pivots.s1p2.filter(p => !S2.has(key(p))).slice(0, 5).map(p => ({ ...p, berlin: berlin(p.t) }));
  const nurStr2 = L.pivots.s2.filter(p => !P2.has(key(p))).slice(0, 5).map(p => ({ ...p, berlin: berlin(p.t) }));

  // Erste Abweichungen: Beginn jeder Strecke, in der ein Merkmal abweicht (nur Haupt-/angezeigte Richtung und Protected).
  const abw = [];
  const prev = {};
  for (const z of rows) for (const k of ['hauptrichtung', 'angezeigteRichtung', 'protected']) {
    const ok = m[k](z);
    if (!ok && prev[k] !== false) abw.push({ berlin: berlin(z.T), T: z.T, merkmal: k, anker: berlin(z.anchor),
      str1: { outer: z.s1.outer, inner: z.s1.inner, tiefe: z.s1.tiefe, prot: z.s1.protInner ?? z.s1.protOuter },
      str2: z.s2, prot1Berlin: (z.s1.protInner ?? z.s1.protOuter) ? berlin((z.s1.protInner ?? z.s1.protOuter).zeit) : null,
      prot2Berlin: z.s2.prot ? berlin(z.s2.prot.zeit) : null });
    prev[k] = ok;
  }
  out.push({ symbol: L.symbol, schluesse: L.zeilen.length, mitStr1Zustand: rows.length, kausalStichprobeStr2: L.kausalStichprobeStr2,
    quoten, events, pivots, nurStr1P2, nurStr2, abweichungsStrecken: abw.length, ersteAbweichungen: abw.slice(0, 15),
    str2Phasen: Object.entries(rows.reduce((a, z) => ({ ...a, [z.s2.phase]: (a[z.s2.phase] ?? 0) + 1 }), {})),
    str1Tiefe: Object.entries(rows.reduce((a, z) => ({ ...a, [z.s1.tiefe]: (a[z.s1.tiefe] ?? 0) + 1 }), {})) });
}
console.log(JSON.stringify(out, null, 1));
