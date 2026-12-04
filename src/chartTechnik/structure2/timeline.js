// Struktur 2.0 fürs Phasen-Pane: Phasen-Intervalle und Zickzack je Ebene, so wie sie zum Zeitpunkt
// asOf bekannt waren (Replay zeigt nie Umfärbungen aus der Zukunft).
import { phaseAt } from './chain.js';
import { firstAfter } from './pivots.js';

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

// Pivots einer Ebene als Chart-Marker (Form von dailyPivotMarkers.js), nur bis asOf bestätigte. Auf
// kleinerem Chart-TF sitzt der Marker auf der Kerze, die das Extrem innerhalb der Ebenen-Kerze bildet.
export function chartPivots(level, { asOf = Infinity, candles = [] } = {}) {
  return level.pivots.filter(p => p.knownAt <= asOf).map(p => {
    let at = p.zeit;
    for (let i = firstAfter(candles, p.zeit - 1); i < candles.length && candles[i].time < p.zeit + level.sec; i++) {
      if (candles[i][p.typ] === p.preis) { at = candles[i].time; break; }
    }
    return { dir: p.typ === 'high' ? 1 : -1, price: p.preis, pivotTime: p.zeit, structureStartTime: at };
  });
}

// Ladeplan des Phasen-Panes: 4H und 1H mindestens ein Jahr, sonst sieht 4H die Gegenbewegung der
// Kind-Ebene nicht und zeigt eine Korrektur still als Trend. M5 ~10 Wochen (cTrader-Maximum je Abruf), damit 1H
// im sichtbaren Bereich Kind-Daten hat; davor schraffiert „Kind-Daten fehlen“.
export const PANE_LOAD = [["4h", 2400], ["1h", 9000], ["15m", 700], ["5m", 14000]];
export const PANE_ROWS = ["4H", "1H", "M5"];
// Die oberste Zeile rechnet auf 4H-Kerzen, liest aber den Tagestrend (Philip, 01.12.); 4H liefert nur das Timing.
const ROW_LABEL = { "4H": "1D / 4H" };

// Zeilen fürs Pane. ohneKindBis: bis dahin rechnet die Ebene ohne Kind-Daten (kein Top-down möglich);
// das Pane kennzeichnet den Bereich, statt ihn „falsch sicher“ aussehen zu lassen.
export function buildPaneRows(chain, { asOf, from, rows = PANE_ROWS }) {
  return rows.map(tf => {
    const level = chain.levels[tf];
    const child = level.child;
    return {
      tf,
      label: ROW_LABEL[tf] ?? tf,
      intervals: phaseIntervals(level, { asOf, from, to: asOf }),
      zigzag: zigzag(level, { asOf }),
      ohneKindBis: child ? (child.candles[0]?.time ?? Infinity) : null,
    };
  });
}
