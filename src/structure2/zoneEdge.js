// Chart-Geometrie der 4H-Zonen für die H4 Analyse: Star-/Session-Kante wie beim Chart-OB (_shared/obSessionEdge.js), mit Zeitpunkt, ab
// dem sie gilt. Die Zonen der Kette (detectZones) bleiben unverändert: ohne Zeitpunkt sähe ein früher Stand die spätere Kante.
import { c1EdgeCandidate } from '../../supabase/functions/_shared/obSessionEdge.js';

// markiert: 4H-Kerzen mit Session-Markierung (htfObCandles); ohne sie bleiben die Zonen, wie sie sind.
export function zonenMitKante(zonen, markiert) {
  const idx = new Map(markiert.map((c, i) => [c.time, i]));
  return zonen.map(z => {
    const i = idx.get(z.startTime);
    const kante = i >= 2 ? c1EdgeCandidate(markiert[i - 2], markiert[i - 1], markiert[i], z.dir) : null;
    return kante ? { ...z, kante } : z;
  });
}

// Geometrie zur Kerze mit dieser Open-Time, wie applyPendingEdge im Chart.
export function zoneZu(zone, zeit) {
  if (!zone.kante) return zone;
  const { kante, ...z } = zone;
  if (zeit < kante.knownAt) return z;
  return z.dir > 0 ? { ...z, bottom: kante.price } : { ...z, top: kante.price };
}
