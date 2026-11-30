// Struktur 2.0 fürs Phasen-Pane: Phasen-Intervalle und Zickzack je Ebene, so wie sie zum Zeitpunkt
// asOf bekannt waren (Replay zeigt nie Umfärbungen aus der Zukunft).
import { phaseAt } from './chain.js';

// Intervalle gleicher Phase. Phasen ändern sich nur an Einträgen der Ebene selbst, ihrer Kind-Ebene
// (Korrektur von oben) oder an Drehungen; dazwischen reicht eine Abfrage je Wechselstelle.
// ponytail: je Wechselstelle eine phaseAt-Abfrage (linear in den Einträgen), Index nach Zeit, falls das Pane ruckelt.
export function phaseIntervals(level, { asOf = Infinity, from = -Infinity, to = Infinity } = {}) {
  const stellen = new Set([from]);
  for (const L of [level, level.child].filter(Boolean)) {
    for (const r of L.segments) if (r.knownAt <= asOf && r.von > from && r.von < to) stellen.add(r.von);
    for (const d of L.drehungen ?? []) if (d.knownAt <= asOf && d.zeit > from && d.zeit < to) stellen.add(d.zeit);
  }
  const out = [];
  for (const t of [...stellen].sort((a, b) => a - b)) {
    const p = phaseAt(level, t, { asOf });
    if (!p.phase) continue;
    const last = out.at(-1);
    if (last && last.phase === p.phase && last.richtung === p.richtung) continue;
    if (last) last.bis = t;
    out.push({ von: t, bis: to, phase: p.phase, richtung: p.richtung, status: p.status });
  }
  return out;
}

// Zickzack der bis asOf bestätigten Pivots; zwei gleichartige in Folge → nur das extremere.
export function zigzag(level, { asOf = Infinity } = {}) {
  const out = [];
  for (const p of [...level.pivots].filter(p => p.knownAt <= asOf).sort((a, b) => a.zeit - b.zeit)) {
    const last = out.at(-1);
    if (last?.typ === p.typ) {
      if (p.typ === 'high' ? p.preis > last.preis : p.preis < last.preis) out[out.length - 1] = p;
    } else out.push(p);
  }
  return out.map(({ typ, zeit, preis }) => ({ typ, zeit, preis }));
}
