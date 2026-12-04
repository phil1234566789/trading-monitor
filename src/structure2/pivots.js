// Struktur 2.0: Pivots je Ebene. Pivot = Fraktal 2/2 (marktstruktur.md, Pivot Point).
export const BAR_SEC = { '4H': 14400, '1H': 3600, M15: 900, M5: 300 };
export const BAR_KEY = { '4H': '4h', '1H': '1h', M15: '15m', M5: '5m' };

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


// Rückkehr nach einem Ausbruch über/unter preis (richtung +1 = nach oben): Zeit der ersten Kerze ab `ab`
// (bis `bis`), die wieder dahinter schließt, sonst null. Ausbruch mit Rückkehr = Sweep (H4 Analyse, Korrektur).
export function schlussZurueck(candles, ab, preis, richtung, bis = Infinity) {
  for (let i = firstAfter(candles, ab - 1); i < candles.length && candles[i].time <= bis; i++) {
    if (richtung > 0 ? candles[i].close < preis : candles[i].close > preis) return candles[i].time;
  }
  return null;
}
