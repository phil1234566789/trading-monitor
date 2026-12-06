// Phasen-Pane Struktur 2.0: je Ebene (4H, 1H, M5) eine Zeile mit Phasen-Hintergrund, Beschriftung
// und Zickzack der bestätigten Pivots, eingefärbt nach Phase. Zeichnet im Pixelraum der Pane, damit die
// Zeilen unabhängig von Preisniveaus nebeneinander lesbar sind (eigene Y-Skalierung je Zeile).
import { cssColor } from "./chartColors.js";
import { chartEventCoordinate } from "./chartEventCoordinate.js";

// Literale Schlüssel (test/chartColors.test.js prüft, dass jeder Farb-Key irgendwo gelesen wird).
const PHASE_COLOR = {
  up: "structurePhaseUp",
  down: "structurePhaseDown",
  korrektur: "structurePhaseKorrektur",
  konsolidierung: "structurePhaseKonsolidierung",
  unbestaetigt: "structurePhaseUnbestaetigt",
};
export const PHASE_LABEL = { up: "Aufwärts", down: "Abwärts", korrektur: "Korrektur", konsolidierung: "Konsolidierung", unbestaetigt: "unbestätigt" };
const FONT = '-apple-system, "Segoe UI", Roboto, sans-serif';
// Beschriftungsstreifen oben je Zeile; das Zickzack liegt darunter und wird nie überschrieben.
const LABEL_H = 13;

// Zeit → x. Außerhalb der geladenen Chartkerzen linear über den Kerzenabstand weitergerechnet (Wochenenden
// ungenau, liegt aber außerhalb des Bildes): 4H-Pivots vor dem Ausschnitt geben so trotzdem die
// Richtung des Schenkels, der durch das Bild läuft.
function xOf(timeScale, candles, barSeconds, t) {
  if (!candles.length) return null;
  const spacing = timeScale.options().barSpacing, first = candles[0].time, last = candles.at(-1).time;
  if (t < first) { const x0 = timeScale.timeToCoordinate(first); return x0 == null ? null : x0 - (first - t) / barSeconds * spacing; }
  if (t >= last + barSeconds) { const x1 = timeScale.timeToCoordinate(last); return x1 == null ? null : x1 + (t - last) / barSeconds * spacing; }
  return chartEventCoordinate(timeScale, candles, t, barSeconds);
}

class Structure2Renderer {
  constructor(source) { this._s = source; }

  draw(target) {
    const { _chart: chart, _data: data } = this._s;
    if (!chart || !data?.rows.length) return;
    target.useBitmapCoordinateSpace(scope => {
      const ctx = scope.context, hr = scope.horizontalPixelRatio, vr = scope.verticalPixelRatio;
      const W = scope.mediaSize.width, H = scope.mediaSize.height, rowH = H / data.rows.length;
      const ts = chart.timeScale();
      const x = t => xOf(ts, data.candles, data.barSeconds, t);
      data.rows.forEach((row, i) => {
        const top = i * rowH;
        const labels = [];
        for (const iv of row.intervals) {
          const x0 = x(iv.von), x1 = x(iv.bis);
          if (x0 == null || x1 == null || x1 < 0 || x0 > W) continue;
          const xa = Math.max(x0, 0), xb = Math.min(x1, W);
          const color = cssColor(PHASE_COLOR[iv.phase]);
          ctx.globalAlpha = 0.16;
          ctx.fillStyle = color;
          ctx.fillRect(xa * hr, top * vr, (xb - xa) * hr, rowH * vr);
          ctx.globalAlpha = 1;
          if (iv.phase === 'unbestaetigt') {
            // Unbestätigt gestrichelt umrandet, wie im Struktur-Katalog.
            ctx.strokeStyle = color;
            ctx.setLineDash([5 * hr, 4 * hr]);
            ctx.strokeRect(xa * hr, (top + 1) * vr, (xb - xa) * hr, (rowH - 2) * vr);
            ctx.setLineDash([]);
          }
          labels.push({ xa, xb, color, text: PHASE_LABEL[iv.phase] });
        }
        // Schmale Stücke auch beschriften, sonst las man an der Live-Kante das Label der Phase davor (EUR M5 03.12. 16:05).
        // Abstand 34 px nur für breite Stücke: er hält das Zeilen-Label links frei. Von rechts gezeichnet: Überlappen
        // sich zwei, fällt das ältere weg, das jüngste (Live-Kante) bleibt.
        ctx.font = `${10 * vr}px ${FONT}`;
        ctx.textBaseline = 'top';
        let frei = Infinity;
        for (const l of labels.reverse()) {
          const w = ctx.measureText(l.text).width / hr;
          const lx = Math.min(l.xb - l.xa > 70 ? l.xa + 34 : Math.max(l.xa + 2, 30), W - w - 2);
          if (lx + w + 4 > frei) continue;
          ctx.fillStyle = l.color;
          ctx.fillText(l.text, lx * hr, (top + 2) * vr);
          frei = lx;
        }
        this._ohneKind(ctx, row, top, rowH, x, W, hr, vr);
        this._zigzag(ctx, row, top, rowH, x, W, hr, vr);
        ctx.fillStyle = cssColor('structurePhaseKonsolidierung');
        ctx.font = `bold ${10 * vr}px ${FONT}`;
        ctx.textBaseline = 'top';
        ctx.fillText(row.label ?? row.tf, 4 * hr, (top + 2) * vr);
        if (i) {
          ctx.fillRect(0, top * vr, W * hr, Math.max(1, vr));
        }
      });
    });
  }

  // Ohne Kind-Daten kann die Ebene keine Korrektur von unten sehen: schraffiert + Hinweis statt still
  // „falsch sicher“ (sonst Trend statt Korrektur).
  _ohneKind(ctx, row, top, rowH, x, W, hr, vr) {
    if (row.ohneKindBis == null) return;
    const xb = Math.min(row.ohneKindBis === Infinity ? W : x(row.ohneKindBis) ?? W, W);
    if (xb <= 0) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, top * vr, xb * hr, rowH * vr);
    ctx.clip();
    ctx.strokeStyle = cssColor('structurePhaseKonsolidierung');
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = hr;
    for (let s = -rowH; s < xb; s += 8) {
      ctx.beginPath();
      ctx.moveTo(s * hr, (top + rowH) * vr);
      ctx.lineTo((s + rowH) * hr, top * vr);
      ctx.stroke();
    }
    ctx.restore();
    if (xb > 110) {
      ctx.fillStyle = cssColor('structurePhaseKonsolidierung');
      ctx.font = `${10 * vr}px ${FONT}`;
      ctx.textBaseline = 'top';
      ctx.textAlign = 'right';
      ctx.fillText('Kind-Daten fehlen', (xb - 6) * hr, (top + 2) * vr);
      ctx.textAlign = 'left';
    }
  }

  // Y je Zeile aus den sichtbaren Pivots (plus je einem Nachbarn), sonst wäre 4H auf einem Intraday-
  // Ausschnitt eine flache Linie.
  _zigzag(ctx, row, top, rowH, x, W, hr, vr) {
    // Offenes Bein: vom letzten bestätigten Pivot zum letzten Schlusskurs.
    const pts = [...row.zigzag, ...(row.live ? [row.live] : [])].map(p => ({ ...p, x: x(p.zeit) })).filter(p => p.x != null);
    const firstVis = pts.findIndex(p => p.x >= 0), lastVis = pts.findLastIndex(p => p.x <= W);
    if (firstVis < 0 || lastVis < 0) return;
    const vis = pts.slice(Math.max(0, firstVis - 1), lastVis + 2);
    const lo = Math.min(...vis.map(p => p.preis)), hi = Math.max(...vis.map(p => p.preis));
    const y0 = top + LABEL_H + 3, h = rowH - LABEL_H - 7;
    const y = v => y0 + (hi === lo ? 0.5 : (hi - v) / (hi - lo)) * h;
    ctx.lineWidth = 1.6 * hr;
    for (let k = 1; k < vis.length; k++) {
      const a = vis[k - 1], b = vis[k], mid = (a.zeit + b.zeit) / 2;
      const iv = row.intervals.find(v => v.von <= mid && mid < v.bis);
      ctx.strokeStyle = cssColor(PHASE_COLOR[iv?.phase] ?? 'structurePhaseKonsolidierung');
      ctx.beginPath();
      ctx.moveTo(a.x * hr, y(a.preis) * vr);
      ctx.lineTo(b.x * hr, y(b.preis) * vr);
      ctx.stroke();
    }
  }
}

class Structure2PaneView {
  constructor(source) { this._source = source; }
  update() {}
  renderer() { return new Structure2Renderer(this._source); }
}

export class Structure2PanePrimitive {
  constructor() {
    this._data = null;
    this._chart = null;
    this._paneViews = [new Structure2PaneView(this)];
  }
  attached({ chart, requestUpdate }) { this._chart = chart; this._requestUpdate = requestUpdate; }
  detached() { this._chart = null; }
  // data: { rows: [{ tf, intervals, zigzag }], candles: Chartkerzen, barSeconds }
  setData(data) { this._data = data; this._requestUpdate?.(); }
  updateAllViews() {}
  paneViews() { return this._paneViews; }
}
