// Feste Kerzengröße für die Lib-Dokumentation: Kerzenbreite und Preis pro Pixel statt "auf die Fläche strecken",
// sonst sehen 3 Gold-Kerzen riesig und 72 GBPUSD-Kerzen gestaucht aus. Ein Fall darf beides über `chart` überschreiben.
export const BAR_SPACING = 16;
// Startwerte am Bild abgestimmt (Forex 0,1 Pip/px, Gold 10 Cent/px).
export const PRICE_PER_PX = { GBPUSD: 0.00001, EURUSD: 0.00001, XAUUSD: 0.1 };
const MARKER_CHAR_PX = 7, PRICE_AXIS_PX = 80, TIME_AXIS_PX = 28, MARKER_PX = 50, MIN_PLOT_PX = 120, MAX_PLOT_PX = 560, MIN_WIDTH_PX = 400;

// Marker-Texte derselben Zeile (über/unter der Kerze) dürfen sich nicht überlappen: Kerzenabstand × Lücke ≥ halbe Textbreiten.
function markerSpacing(candles, markers) {
  const index = new Map(candles.map((c, i) => [c.time, i]));
  let need = 0;
  for (const row of ['aboveBar', 'belowBar']) {
    const sorted = markers.filter((m) => m.position === row).toSorted((a, b) => a.time - b.time);
    for (let i = 1; i < sorted.length; i++) {
      const gap = index.get(sorted[i].time) - index.get(sorted[i - 1].time);
      if (gap > 0) need = Math.max(need, ((sorted[i].text.length + sorted[i - 1].text.length) / 2 + 1) * MARKER_CHAR_PX / gap);
    }
  }
  return Math.ceil(need);
}

// prices: Kerzen plus Overlay-Preise (Level, Zonen), damit nichts aus dem Bild fällt; markers: wie createSeriesMarkers.
export function caseChartGeometry(candles, prices, symbol, { barSpacing: fixed = BAR_SPACING, pricePerPx = PRICE_PER_PX[symbol] } = {}, markers = []) {
  const barSpacing = Math.max(fixed, markerSpacing(candles, markers));
  const lows = [...candles.map((c) => c.low), ...prices], highs = [...candles.map((c) => c.high), ...prices];
  const lo = Math.min(...lows), hi = Math.max(...highs), mid = (lo + hi) / 2;
  // Über MAX_PLOT_PX wird der Maßstab gröber statt endlos höher; die Marker-Ränder bleiben dabei echte Pixel.
  const ppx = Math.max(pricePerPx, (hi - lo) / (MAX_PLOT_PX - 2 * MARKER_PX));
  const plot = Math.max(MIN_PLOT_PX, (hi - lo) / ppx + 2 * MARKER_PX);
  const span = plot * ppx;
  const width = Math.max(MIN_WIDTH_PX, (candles.length + 3) * barSpacing + PRICE_AXIS_PX);
  return {
    width,
    // Wenige Kerzen mittig statt links an der Kante (Marker-Texte würden abgeschnitten).
    rightOffset: Math.max(2, ((width - PRICE_AXIS_PX) / barSpacing - candles.length) / 2),
    height: Math.round(plot) + TIME_AXIS_PX,
    barSpacing,
    priceRange: { minValue: mid - span / 2, maxValue: mid + span / 2 },
  };
}
