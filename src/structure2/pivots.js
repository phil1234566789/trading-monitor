// Struktur 2.0: Pivots und ATR je Ebene. Pivot = Fraktal 2/2 (marktstruktur.md, Pivot Point);
// D1 kommt aus daily_structure_pivots (Williams-Periode 4) und steht deshalb erst 4 Kerzen später fest.
export const BAR_SEC = { D1: 86400, '4H': 14400, '1H': 3600, M15: 900, M5: 300 };
export const BAR_KEY = { D1: '1D', '4H': '4h', '1H': '1h', M15: '15m', M5: '5m' };

// Index der ersten Kerze mit time > t (Kerzen aufsteigend sortiert).
export function firstAfter(candles, t) {
  let lo = 0, hi = candles.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (candles[m].time <= t) lo = m + 1; else hi = m; }
  return lo;
}

// knownAt = Schluss der lag-ten Kerze nach dem Pivot; fehlt sie, ist das Pivot noch nicht bekannt.
function knownAtOf(candles, idx, lag, sec) {
  const k = candles[idx + lag];
  return k ? k.time + sec : Infinity;
}

export function findFractals(candles, sec, lag = 2) {
  const out = [];
  for (let i = lag; i < candles.length - lag; i++) {
    let hi = true, lo = true;
    for (let j = 1; j <= lag; j++) {
      if (!(candles[i - j].high < candles[i].high && candles[i + j].high < candles[i].high)) hi = false;
      if (!(candles[i - j].low > candles[i].low && candles[i + j].low > candles[i].low)) lo = false;
    }
    const knownAt = knownAtOf(candles, i, lag, sec);
    if (hi) out.push({ typ: 'high', zeit: candles[i].time, preis: candles[i].high, idx: i, knownAt });
    if (lo) out.push({ typ: 'low', zeit: candles[i].time, preis: candles[i].low, idx: i, knownAt });
  }
  return out;
}

// Vorgegebene Pivots (D1-Tabelle) auf die Kerzen legen; ohne passende Kerze kein Pivot.
export function pivotsFromTable(table, candles, sec, lag) {
  const idxByTime = new Map(candles.map((c, i) => [c.time, i]));
  const out = [];
  for (const p of table) {
    const i = idxByTime.get(p.time);
    if (i === undefined) continue;
    const typ = p.direction === 'high' ? 'high' : 'low';
    out.push({ typ, zeit: p.time, preis: p.price, idx: i, knownAt: knownAtOf(candles, i, lag, sec) });
  }
  return out.filter(p => p.knownAt < Infinity).sort((a, b) => a.zeit - b.zeit);
}
