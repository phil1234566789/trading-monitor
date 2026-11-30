// Baut aus den Katalog-Schemata (Pseudochart, Tab „Struktur-Katalog“, x/y je 0–100) Kerzen.
// Zwischen zwei Punkten läuft der Schluss linear, so ist jeder Knick ein sauberes Fraktal 2/2.
// Der feste Docht gibt eine realistische ATR, damit „gleich“ (0,25 ATR) die ≈-Pivots trifft.
export const T0 = Date.parse('2026-03-02T00:00:00Z') / 1000;

export function candlesFromPts(pts, { barsPerX = 2, barSec = 300, wick = 5, extra = [] } = {}) {
  const x0 = pts[0][0], x1 = pts.at(-1)[0];
  const n = Math.round((x1 - x0) * barsPerX);
  const at = x => {
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
      if (x <= bx) return ay + (by - ay) * (x - ax) / (bx - ax);
    }
    return pts.at(-1)[1];
  };
  // Open = Close: so liegt das Hoch nur an der Knick-Kerze am höchsten (strenges Fraktal);
  // mit Open = Vorschluss hätte die Kerze danach dasselbe Hoch.
  const out = [];
  for (let i = 0; i <= n; i++) {
    const x = x0 + i / barsPerX;
    const close = at(x);
    out.push({ time: T0 + Math.round(x * barsPerX) * barSec, open: close, high: close + wick, low: close - wick, close });
  }
  // Explizite Kerzen [x, o, h, l, c] aus dem Schema ersetzen die erzeugte Kerze an dieser Stelle.
  for (const [x, o, h, l, c] of extra) {
    const t = T0 + Math.round(x * barsPerX) * barSec;
    const i = out.findIndex(k => k.time === t);
    out[i] = { time: t, open: o, high: h, low: l, close: c };
  }
  return out;
}

export const timeAtX = (x, { barsPerX = 2, barSec = 300 } = {}) => T0 + Math.round(x * barsPerX) * barSec;

// Short-Seite: Preis an 100 spiegeln, damit jedes Schema auch gespiegelt geprüft wird.
export const mirrorPts = pts => pts.map(([x, y, ...r]) => [x, 100 - y, ...r]);
export const mirrorExtra = extra => extra.map(([x, o, h, l, c]) => [x, 100 - o, 100 - l, 100 - h, 100 - c]);
const MIRROR = { up: 'down', down: 'up' };
export const mirrorPhase = p => MIRROR[p] ?? p;

// H1 aus M5 aggregieren, damit beide Ebenen dieselben Kerzen sehen (wie im echten Chart).
export function aggregate(candles, barSec) {
  const out = [];
  for (const c of candles) {
    const t = Math.floor(c.time / barSec) * barSec;
    const last = out.at(-1);
    if (last?.time === t) {
      last.high = Math.max(last.high, c.high); last.low = Math.min(last.low, c.low); last.close = c.close;
    } else out.push({ time: t, open: c.open, high: c.high, low: c.low, close: c.close });
  }
  return out;
}
