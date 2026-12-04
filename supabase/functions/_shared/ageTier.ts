// Alters-Einstufung kommt aus der Chart-Technik-Lib (src/chartTechnik/ageTier.ts). Hier bleiben nur die Backend-Helfer
// drumherum: die Stunden-Schwellen für db.ts und das Sweep-Alter in Stunden.
import { businessSecondsBetween, MAJOR_MIN_SECONDS, MINOR_MAX_SECONDS } from "../../../src/chartTechnik/index.ts";

export { businessSecondsBetween, classifyAge, MAJOR_MIN_SECONDS, MINOR_MAX_SECONDS, type AgeTier } from "../../../src/chartTechnik/index.ts";

export const MINOR_MAX_HOURS = MINOR_MAX_SECONDS / 3600;
export const MAJOR_MIN_HOURS = MAJOR_MIN_SECONDS / 3600;

// Wie lange das gesweepte Level (ls_pivot_time) schon bestand, BEVOR es tatsächlich gesweept wurde
// (ls_touched_time) — ein frisch entstandenes Level, das sofort fällt, gegen ein altes, das erst
// nach Tagen fällt. NICHT ls_touched_time->ob_start_time: das ist durch obMaxDelaySec
// (_shared/tradeSetup.ts) algorithmisch auf 60 Minuten gedeckelt und als Merkmal damit wirkungslos.
// Business-Stunden (Wochenende raus), damit derselbe Sweep im Chart-Label und im Telegram-Alarm
// dieselbe Klasse ergibt. Wird nirgends persistiert, nur zur Laufzeit fuer den Alarmtext gerechnet.
export function computeSweepAgeHours(lsTouchedTimeSec: number, lsPivotTimeSec: number): number {
  return businessSecondsBetween(lsPivotTimeSec, lsTouchedTimeSec) / 3600;
}
