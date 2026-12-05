import { fromPips } from "../pipConfig.js";
import { strategyDistance } from "../instrumentConfig.js";
import { berlinDateStrFor } from "../berlinTime.js";
import { businessSecondsBetween, classifyAge } from "./ageTier.ts";
import { detectRsiDivergenceHistory } from "./rsi.js";

// find_anti_confluences: einzige Definition für TSC-Lupe (PriceChart) und MCP-Tool. Datenbeschaffung (Kerzen, DB-Zeilen,
// Verifikation persistierter 5M-Zonen) bleibt beim Aufrufer. Zonen-Regel aus 06-dealing-range-validieren.md (trading-Repo):
// Short-Zone = [tiefstes Short-Target, aktueller Preis], Long spiegelt. Anti-Confluence = alles Gegenläufige in der Zone, dazu
// zwei zonenfreie Regeln: unberührte Gegen-OB knapp hinter der Invalidierung und Major/Medium-Inducements von heute.
export const MAX_HELD_OB_AGE_DAYS = 14;
export const MAX_INVALIDATION_OB_DISTANCE_PIPS = 10;
const DAY_SECONDS = 86400;
// Ein Inducement ist laut Handbuch ein LQ-Sweep auf 1H/4H (trading-Repo liquidität.md), M5 zählt nicht.
const INDUCEMENT_TIMEFRAMES = new Set(["1H", "4H"]);

const inBand = (price, low, high) => price >= low && price <= high;
const byDistance = (getPrice, ref) => (a, b) => Math.abs(getPrice(a) - ref) - Math.abs(getPrice(b) - ref);
// Ohne Analysezeitpunkt gibt es kein "heute" — dann greift keine Tagesregel.
const sameBerlinDay = (sec, nowSec) => nowSec == null || (sec != null && berlinDateStrFor(sec) === berlinDateStrFor(nowSec));

// zones: dir/top/bottom/touched/invalidated/endTime/timeframe. Alle offenen UND gehaltenen Gegen-OBs der Zone, nicht nur die nächsten N.
// Gehaltene M5-OB zählt nur am selben Handelstag (endTime friert beim Touch ein): ein M5-Touch von vor Tagen ist kein
// Gegenargument mehr. HTF bleibt beim 14-Tage-Fenster.
export function findAntiConfluenceObCandidates(zones, { direction, zoneLow, zoneHigh, currentPrice, nowSec }) {
  const wantedDir = direction === "short" ? 1 : -1;
  return (zones ?? [])
    .filter((z) => z.dir === wantedDir && !z.invalidated)
    .map((z) => ({ ...z, edgePrice: direction === "short" ? z.top : z.bottom, held: z.touched }))
    .filter((z) => inBand(z.edgePrice, zoneLow, zoneHigh))
    .filter((z) => {
      if (!z.held) return true;
      if (z.timeframe === "5M") return sameBerlinDay(z.endTime, nowSec);
      return (nowSec - z.endTime) / DAY_SECONDS <= MAX_HELD_OB_AGE_DAYS;
    })
    .sort(byDistance((z) => z.edgePrice, currentPrice));
}

// levels: price/dir (1 Hoch, -1 Tief)/pivotTime/touched/touchedTime/timeframe. Ein bullischer Sweep ist ein berührtes Tief.
export function findAntiConfluenceSweepCandidates(levels, { direction, zoneLow, zoneHigh, currentPrice, nowSec }) {
  const wantedLevelDir = direction === "short" ? -1 : 1;
  return (levels ?? [])
    .filter((l) => l.dir === wantedLevelDir && l.touched)
    .filter((l) => inBand(l.price, zoneLow, zoneHigh) || isFreshCounterInducement(l, nowSec))
    .sort(byDistance((l) => l.price, currentPrice));
}

// Zonenfrei: ein Inducement ist ein bereits gelaufener Sweep und liegt am Extrem der bisherigen Bewegung, oft jenseits des
// eigenen Ziels, wo die Zonen-Regel es nie findet. Minor bleibt zonengebunden, sonst zählt jedes heute abgeräumte Level.
export function isFreshCounterInducement(level, nowSec) {
  if (nowSec == null || level.touchedTime == null || level.pivotTime == null) return false;
  if (!INDUCEMENT_TIMEFRAMES.has(level.timeframe?.toUpperCase())) return false;
  if (!sameBerlinDay(level.touchedTime, nowSec)) return false;
  return classifyAge(businessSecondsBetween(level.pivotTime, level.touchedTime)) !== "minor";
}

// divergences: detectRsiDivergenceHistory ({type, toPrice, toTime}); toPrice/toTime = jüngerer Schwungpunkt, zählt nur heute.
export function findAntiConfluenceDivergenceCandidates(divergences, { direction, zoneLow, zoneHigh, currentPrice, nowSec }) {
  const wantedType = direction === "short" ? "bullish" : "bearish";
  return (divergences ?? [])
    .filter((d) => d.type === wantedType)
    .filter((d) => inBand(d.toPrice, zoneLow, zoneHigh))
    .filter((d) => sameBerlinDay(d.toTime, nowSec))
    .sort(byDistance((d) => d.toPrice, currentPrice));
}

// Zonenfrei: unberührte Gegen-OB knapp hinter der Invalidierung wirkt als Magnet. Die der Invalidierung zugewandte Kante zählt.
// Abstand je Instrument skaliert (strategyDistance), sonst wären 10 Pips bei XAU 0,001 USD.
export function findInvalidationObCandidates(zones, { direction, invalidation, maxPips = MAX_INVALIDATION_OB_DISTANCE_PIPS, instrument }) {
  if (invalidation == null) return [];
  const wantedDir = direction === "short" ? -1 : 1;
  const maxDistance = strategyDistance(fromPips(maxPips), instrument);
  return (zones ?? [])
    .filter((z) => z.dir === wantedDir && !z.touched && !z.invalidated)
    .map((z) => ({ ...z, edgePrice: direction === "short" ? z.bottom : z.top }))
    .filter((z) => {
      const distance = direction === "short" ? z.edgePrice - invalidation : invalidation - z.edgePrice;
      return distance >= 0 && distance <= maxDistance;
    })
    .sort(byDistance((z) => z.edgePrice, invalidation));
}

// zoneBoundPrice = ferne Zonenkante (tiefstes Short- bzw. höchstes Long-Target). candles = M5 für die RSI-Divergenz.
export function antiConfluenceCandidates({ direction, zoneBoundPrice, currentPrice, invalidation, obZones, liquidityLevels, candles, nowSec, instrument }) {
  const zoneLow = direction === "short" ? zoneBoundPrice : currentPrice;
  const zoneHigh = direction === "short" ? currentPrice : zoneBoundPrice;
  const band = { direction, zoneLow, zoneHigh, currentPrice, nowSec };
  return {
    obCandidates: findAntiConfluenceObCandidates(obZones, band),
    sweepCandidates: findAntiConfluenceSweepCandidates(liquidityLevels, band),
    divergenceCandidates: findAntiConfluenceDivergenceCandidates(detectRsiDivergenceHistory(candles), band),
    invalidationObCandidates: findInvalidationObCandidates(obZones, { direction, invalidation, instrument }),
  };
}
