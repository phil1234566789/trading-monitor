// Die eine Stelle, an der Struktur 2.0 die Kanten einer OB-Zone liest: Geometrie zur Kerze mit dieser Open-Time, angewandt mit demselben
// applyPendingEdge wie beim Chart-OB. zone.kante (price, knownAt) kommt aus detectOrderBlocksWithEdge.
import { applyPendingEdge } from '../obSessionEdge.js';
import { candleInvalidatesOrderBlock, candleTouchesOrderBlock } from '../orderBlockDetection.js';
import { firstAfter } from './pivots.js';

// Je Zone gibt es nur zwei Geometrien (vor/ab kante.knownAt, Bedingung wie in applyPendingEdge); zoneZu lief je Zone × Kerze × Stand und
// kopierte jedes Mal. Die Rückgabe ist geteilt wie schon ohne Kante (dann die Zone selbst): Aufrufer ändern sie nicht.
const geometrien = new WeakMap();
export function zoneZu(zone, zeit) {
  if (!zone.kante) return zone;
  const an = !(zeit < zone.kante.knownAt);
  let g = geometrien.get(zone);
  if (!g) geometrien.set(zone, (g = [null, null]));
  return (g[+an] ??= zoneZuNeu(zone, zeit));
}
function zoneZuNeu(zone, zeit) {
  const { kante, ...basis } = zone;
  const z = { ...basis, pendingEdge: kante };
  applyPendingEdge(z, zeit);
  const { pendingEdge, drawStartTime, ...geometrie } = z;
  return geometrie;
}

// Erste Kerze ab knownAt, die die Zone berührt oder bricht (Zeit), nur aus Kerzen bis bis, sonst Infinity. kerzen: dieselbe sortierte
// Serie über alle Stände; je Zone liest der nächste Stand dort weiter, wo der vorige aufhörte (sonst O(n²) über alle Stände).
const wege = new WeakMap();
export function wegBis(kerzen, zone, bis) {
  let m = wege.get(kerzen);
  if (!m) wege.set(kerzen, (m = new Map()));
  let s = m.get(zone);
  if (!s) m.set(zone, (s = { i: firstAfter(kerzen, zone.knownAt - 1), weg: Infinity }));
  for (; s.weg === Infinity && s.i < kerzen.length && kerzen[s.i].time <= bis; s.i++) {
    const c = kerzen[s.i], k = zoneZu(zone, c.time);
    if (candleTouchesOrderBlock(c, k) || candleInvalidatesOrderBlock(c, k)) s.weg = c.time;
  }
  return s.weg <= bis ? s.weg : Infinity;
}
