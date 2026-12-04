// Feste Kerzengröße für die Lib-Dokumentation: Kerzenbreite und Preis pro Pixel statt "auf die Fläche strecken",
// sonst sehen 3 Gold-Kerzen riesig und 72 GBPUSD-Kerzen gestaucht aus. Ein Fall darf beides über `chart` überschreiben.
export const BAR_SPACING = 16;
// Startwerte am Bild abgestimmt (Forex 0,1 Pip/px, Gold 10 Cent/px).
export const PRICE_PER_PX = { GBPUSD: 0.00001, EURUSD: 0.00001, XAUUSD: 0.1 };
const PRICE_AXIS_PX = 80, TIME_AXIS_PX = 28, MARKER_PX = 40, MIN_PLOT_PX = 120, MAX_PLOT_PX = 560, MIN_WIDTH_PX = 240;

// prices: Kerzen plus Overlay-Preise (Level, Zonen), damit nichts aus dem Bild fällt.
export function caseChartGeometry(candles, prices, symbol, { barSpacing = BAR_SPACING, pricePerPx = PRICE_PER_PX[symbol] } = {}) {
  const lows = [...candles.map((c) => c.low), ...prices], highs = [...candles.map((c) => c.high), ...prices];
  const lo = Math.min(...lows), hi = Math.max(...highs), mid = (lo + hi) / 2;
  // Über MAX_PLOT_PX wird gestaucht statt endlos höher.
  const plot = Math.min(MAX_PLOT_PX, Math.max(MIN_PLOT_PX, (hi - lo) / pricePerPx + 2 * MARKER_PX));
  const span = Math.max(hi - lo + 2 * MARKER_PX * pricePerPx, plot * pricePerPx);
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
