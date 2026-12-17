// Die eine Struktur-2.0-Kette für Lauf (tradeSetup3Suche) und Chart-Pane (strukturKetteLaden.js): fortgeschrieben (kettenVerlauf), interner
// Zickzack auf 4H/1H/M5, Kerzen ab festem Start je Ebene. Ein anderer Kerzenanfang ändert Pivots und Phasen, deshalb schneiden beide hier.
import { kettenVerlauf } from "./chartTechnik/index.ts";
import { berlinDayRangeUtcMs, berlinOffsetMinutes } from "./berlinTime.js";

// Berlin-Tage; 4H/1H ein Jahr Vorlauf, damit 4H die Gegenbewegung der Kind-Ebene sieht. Bei XAU beginnt das Archiv erst am 02.01.2026.
export const KETTEN_VON = { "4h": "2025-03-01", "1h": "2025-03-01", "15m": "2025-12-10", "5m": "2025-10-01" };
export const kettenStartSec = (bar) => berlinDayRangeUtcMs(KETTEN_VON[bar]).startUtcMs / 1000;

const offset = (sec) => berlinOffsetMinutes(sec * 1000);

// candles: { '4h', '1h', '15m', '5m' } roh, aufsteigend, optional '1m' (DOB-Ereignisse, ungeschnitten; m1Markiert wie kettenVerlauf);
// sessions des Instruments.
// dobVorher: wie kettenVerlauf (live nur die neuen DOB-Schlüsse rechnen).
export function strukturKette({ symbol, candles, sessions, m1Markiert, dobVorher }) {
  const ab = { ...candles, ...Object.fromEntries(Object.keys(KETTEN_VON).map((bar) => [bar, (candles[bar] ?? []).filter((c) => c.time >= kettenStartSec(bar))])) };
  return kettenVerlauf({ instrument: symbol, candles: ab, sessions, offset, internEbenen: ["4H", "1H", "M5"], m1Markiert, dobVorher });
}
