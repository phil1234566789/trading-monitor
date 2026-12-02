// Die eine Stelle, an der Struktur 2.0 die Kanten einer OB-Zone liest: Geometrie zur Kerze mit dieser Open-Time, angewandt mit demselben
// applyPendingEdge wie beim Chart-OB. zone.kante (price, knownAt) kommt aus detectOrderBlocksWithEdge.
import { applyPendingEdge } from '../../supabase/functions/_shared/obSessionEdge.js';

export function zoneZu(zone, zeit) {
  if (!zone.kante) return zone;
  const { kante, ...basis } = zone;
  const z = { ...basis, pendingEdge: kante };
  applyPendingEdge(z, zeit);
  const { pendingEdge, drawStartTime, ...geometrie } = z;
  return geometrie;
}
