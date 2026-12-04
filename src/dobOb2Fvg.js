// OB2-Impuls-FVG (Philip, nur Messung): Der Impuls, der OB2 bildet, hinterlässt oft eine größere M5-FVG. Beim Retest zum Entry liegt sie
// zwischen Entry und SL gegen den Trade; „so ein Loch zieht den Preis gern noch einmal an“. Messung: analysis/dob-setup/lab-ob2-fvg-2026.json.
// Kausal: offener Teil nur aus M5 vor dem Entry geschlossen plus M1 der angebrochenen M5 bis vor die Entry-Minute und dem Entry-Preis.

// Kandidaten ab OB2-Start − 2 Bars: OB2.startTime ist die Mittelkerze seiner eigenen FVG (orderBlockDetection c2), die größere
// Impuls-FVG sitzt oft eine Kerze davor (25.03.2026: FVG-Kerze 13:15, OB2 13:20).
export const OB2_FVG_LEAD_BARS = 2;

// m5/m1: nach Zeit sortiert, mit markIgnoredCandles markiert. Ein FVG-Fenster mit ignored-Kerze fällt aus (Spread-Hour-Dochte erfinden
// sonst Lücken, wie in orderBlockDetection). Für „erreicht“ zählen ignored-Kerzen mit: echte Brokerpreise, wie im SL/TP-Ausgang.
// Rückgabe: größter offener Teil {bottom, top, near, far, size, candleTime, fullyOpen, entryInside} oder null.
export function dobOb2OpenFvg({ m5, m1, direction, ob2Start, entryTime, entryPrice }) {
  const short = direction === 'short';
  const closed = m5.filter(c => c.time >= ob2Start - (OB2_FVG_LEAD_BARS + 1) * 300 && c.time + 300 <= entryTime);
  const impulse = closed.filter(c => c.time >= ob2Start - OB2_FVG_LEAD_BARS * 300);
  if (!impulse.length) return null;
  // Impuls-Ende = Extrem in Trade-Richtung vor dem Retest (Short: tiefstes Tief).
  const extremeTime = impulse.reduce((a, c) => (short ? c.low < a.low : c.high > a.high) ? c : a).time;
  // Angebrochene M5 bis vor die Entry-Minute: deren Kerzen sind am Entry geschlossen (Entry-Minute selbst zählt wie im Ausgang danach).
  const lastM5End = closed.length ? closed.at(-1).time + 300 : -Infinity;
  const partial = m1.filter(c => c.time >= lastM5End && c.time + 60 <= entryTime);
  let best = null;
  for (let i = 1; i + 1 < closed.length; i++) {
    const [a, mid, b] = [closed[i - 1], closed[i], closed[i + 1]];
    if (mid.time < ob2Start - OB2_FVG_LEAD_BARS * 300 || mid.time > extremeTime) continue;
    if (a.ignored || mid.ignored || b.ignored || mid.time !== a.time + 300 || b.time !== mid.time + 300) continue;
    const bottom = short ? b.high : a.high, top = short ? a.low : b.low;
    if (!(top > bottom)) continue;
    // Gegenseite bis zum Entry: Short höchstes Hoch nach der dritten FVG-Kerze, Long tiefstes Tief; der Entry-Preis zählt mit.
    const after = [...closed.slice(i + 2), ...partial];
    const reached = short ? Math.max(entryPrice, ...after.map(c => c.high)) : Math.min(entryPrice, ...after.map(c => c.low));
    const near = short ? Math.max(bottom, reached) : Math.min(top, reached), far = short ? top : bottom;
    const size = short ? far - near : near - far;
    if (!(size > 0) || (best && size <= best.size)) continue;
    best = { bottom, top, near, far, size, candleTime: mid.time, fullyOpen: near === (short ? bottom : top),
      entryInside: short ? entryPrice >= bottom && entryPrice < top : entryPrice <= top && entryPrice > bottom };
  }
  return best;
}

// Nach dem Entry (M1 ab Entry-Minute bis vor `to`): erste Berührung des offenen Teils (near) und vollständiges Schließen (far).
// Zeiten sind M1-Kerzenstarts.
export function dobFvgFillAfter({ m1, direction, near, far, from, to }) {
  const short = direction === 'short';
  let touchedAt = null, closedAt = null;
  for (const c of m1) {
    if (c.time < from) continue;
    if (c.time >= to) break;
    const extreme = short ? c.high : c.low;
    if (touchedAt == null && (short ? extreme >= near : extreme <= near)) touchedAt = c.time;
    if (short ? extreme >= far : extreme <= far) { closedAt = c.time; break; }
  }
  return { touchedAt, closedAt };
}
