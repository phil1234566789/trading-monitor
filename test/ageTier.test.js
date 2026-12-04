// Die Alters-Einstufung existiert bewusst zweimal (Browser-Bundle vs. Deno-Edge-Runtime, siehe
// CLAUDE.md) — bis 2026-09-10 waren die beiden Kopien aber inhaltlich verschieden (Frontend 1d/7d
// auf Handelszeit, Backend 24h/120h auf Wandzeit), sodass dasselbe Level im Chart "Medium" und im
// Winrate-Filter "Major" hieß. Dieser Test hält beide Kopien deckungsgleich.
import { describe, expect, it } from "vitest";
// Einstufung selbst: src/chartTechnik/ageTier.cases.js.
import { classifyAge, MINOR_MAX_SECONDS, MAJOR_MIN_SECONDS } from "../src/chartTechnik/index.ts";
import {
  classifyAge as classifyAgeBackend,
  businessSecondsBetween as businessSecondsBackend,
  MINOR_MAX_SECONDS as MINOR_MAX_BACKEND,
  MAJOR_MIN_SECONDS as MAJOR_MIN_BACKEND,
} from "../supabase/functions/_shared/ageTier.ts";
import { businessSecondsBetween } from "../src/chartTimeUtils.js";

describe("Frontend- und Backend-Kopie stimmen überein", () => {
  it("gleiche Schwellwerte", () => {
    expect([MINOR_MAX_SECONDS, MAJOR_MIN_SECONDS]).toEqual([MINOR_MAX_BACKEND, MAJOR_MIN_BACKEND]);
  });

  it("gleiche Einstufung und gleiche Handelszeit-Rechnung über einen Monat hinweg", () => {
    const pivot = Date.parse("2026-08-31T14:00:00Z") / 1000;
    for (let h = 0; h <= 24 * 30; h += 7) {
      const end = pivot + h * 3600;
      const seconds = businessSecondsBetween(pivot, end);
      expect(businessSecondsBackend(pivot, end)).toBe(seconds);
      expect(classifyAgeBackend(seconds)).toBe(classifyAge(seconds));
    }
  });
});
