// Erst-Treffer auf M5-Docht ab einem Stand (Wendepunkt- und Gegen-LS-Messung): Sparse-Tables über High/Low, höchstens MAX nach dem Stand.
import fs from 'node:fs';
export const MAX = 14 * 86400;

// Erst-Treffer in O(log n): Sparse-Tables über High/Low der M5-Kerzen, Blöcke überspringen, die den Preis nicht erreichen.
export function m5Index(inst) {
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
