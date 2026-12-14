// Tod der Kraftquelle OB-Retest über die interne M5-Struktur (Short, Long gespiegelt): der interne M5-Schenkel, der in die Box hineinläuft,
// endet in einem Pivot-Hoch. Spätere Schenkel dürfen tiefer enden; wird das Pivot überboten, ist die Kraftquelle gestorben und bleibt es
// („darf nicht … später getradet und als Kraftquelle genutzt werden“). Spezifikation test/structure2RetestPivotTod.test.js.
import { NAME } from './level.js';

export const RETEST_PIVOT_BRUCH = ['docht', 'schluss'];

// retest: { dir, top, bottom, retestZeit } (strukturAnalyse.retests); intern: M5-Ebene mit intern-zickzack (chain.levels.M5.intern).
// bruch: 'docht' (Hoch über dem Pivot) oder 'schluss' (Schlusskurs darüber). Ergebnis: pivot = Ende des ersten Schenkels in der Box
// (null, solange keins bekannt ist), totAb = Schluss der Kerze, die es überbietet (null = lebt), weitere = spätere Schenkelenden in der
// Box bis dahin. Solange die Kraftquelle lebt, ist das erste Pivot zugleich das höchste in der Box.
// ponytail: liegt der Retest vor dem M5-Fenster, gilt das erste Schenkelende in der Box im Fenster; mehr M5 laden, falls das zählt.
export function retestPivotTod(retest, intern, asOf, bruch = 'docht') {
  if (!RETEST_PIVOT_BRUCH.includes(bruch)) throw new RangeError(`structure2: retestPivotTod kennt bruch '${bruch}' nicht`);
  const d = retest.dir, inBox = p => (d < 0 ? p >= retest.bottom : p <= retest.top);
  const enden = intern.segments.filter(s => s.status === 'rueckwirkend' && s.richtung === NAME[d] && s.knownAt <= asOf
    && s.start.zeit >= retest.retestZeit && inBox(s.start.preis)).map(s => s.start).sort((a, b) => a.zeit - b.zeit);
  const pivot = enden[0] ?? null;
  if (!pivot) return { pivot, totAb: null, weitere: 0 };
  const wert = c => (bruch === 'schluss' ? c.close : d < 0 ? c.high : c.low);
  const k = intern.candles.find(c => c.time > pivot.zeit && c.time + intern.sec <= asOf && (wert(c) - pivot.preis) * -d > 0);
  const totAb = k ? k.time + intern.sec : null;
  return { pivot, totAb, weitere: enden.filter(e => e.zeit > pivot.zeit && e.zeit < (totAb ?? Infinity)).length };
}
