// Winrate, Max-DD und ΣR einer Trade-Liste in Entry-Reihenfolge; geteilt von ts3Bericht.mjs und ts3KraftquelleDauer.mjs.
export function kennzahlen(list, status = r => r.r2.status, gewinnR = () => 2) {
  const w = list.filter(r => status(r) === 'success'), l = list.filter(r => status(r) === 'loss');
  let sum = 0, peak = 0, dd = 0;
  for (const r of list) { sum += status(r) === 'success' ? gewinnR(r) : status(r) === 'loss' ? -1 : 0; peak = Math.max(peak, sum); dd = Math.max(dd, peak - sum); }
  return { n: list.length, win: w.length, loss: l.length, sonst: list.length - w.length - l.length,
    wr: w.length + l.length ? `${(w.length / (w.length + l.length) * 100).toFixed(1)} %` : '–', maxDd: `${dd.toFixed(1)} R`, sumR: `${sum >= 0 ? '+' : ''}${sum.toFixed(1)} R` };
}
