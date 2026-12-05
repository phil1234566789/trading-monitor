// find_anti_confluences-Tool: nur Datenbeschaffung, die Regeln stehen in der Chart-Technik-Lib (antiConfluence.js).
import { fetchForexCandles } from "./forexCandles.ts";
import { buildCandidatePool } from "./findTargetCandidates.js";
import { antiConfluenceCandidates } from "../../../src/chartTechnik/index.ts";

// zoneBoundPrice = ferne Zonenkante (tiefstes Short- bzw. höchstes Long-Target aus den trade_targets).
export async function findAntiConfluenceCandidates({ instrument, direction, zoneBoundPrice, invalidation, currentTimeSec }) {
  const effectiveTimeSec = currentTimeSec ?? Math.floor(Date.now() / 1000);
  const [{ liquidityLevels, obZones, m5Candles }, priceCandles] = await Promise.all([
    buildCandidatePool(instrument, effectiveTimeSec),
    fetchForexCandles(instrument, "5m", { count: 1, toMs: effectiveTimeSec * 1000 }),
  ]);
  const currentPrice = priceCandles[priceCandles.length - 1]?.close ?? null;
  if (currentPrice == null) {
    return { instrument, direction, currentPrice: null, obCandidates: [], sweepCandidates: [], divergenceCandidates: [], invalidationObCandidates: [] };
  }
  return {
    instrument,
    direction,
    currentPrice,
    ...antiConfluenceCandidates({
      direction, zoneBoundPrice, currentPrice, invalidation, instrument, nowSec: effectiveTimeSec, candles: m5Candles,
      // Persistierte 5M-Zonen ohne Live-Pendant (kein liveVerified, siehe buildCandidatePool) tragen ein eingefrorenes
      // touched/invalidated: nicht verifizierbar heißt nicht "untouched".
      obZones: obZones.filter((z) => z.timeframe !== "5M" || z.liveVerified),
      liquidityLevels: liquidityLevels.map((l) => ({ ...l, dir: l.direction === "high" ? 1 : -1 })),
    }),
  };
}
