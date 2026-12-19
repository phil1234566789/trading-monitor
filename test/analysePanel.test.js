import { beforeEach, describe, expect, it, vi } from "vitest";
import { createSSRApp } from "vue";
import { renderToString } from "vue/server-renderer";

// Jeder Test lädt die Module frisch: useLocalStorageRef hält je Schlüssel einen Ref im Modul-Cache.
let store;
beforeEach(() => {
  store = {};
  vi.resetModules();
  vi.stubGlobal("localStorage", { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } });
});
const set = (key, value) => { store[`trading-monitor:${key}`] = JSON.stringify(value); };
const toggles = async () => (await import("../src/composables/useAnalyseToggles.js")).useAnalyseToggles();
const main = (t) => [t.showStructure2, ...t.analysen.map((a) => a.on), t.showLsReactionLevels].map((r) => r.value);
const allOff = () => { set("showStructure2", false); };

describe("Schalter „Alle“", () => {
  it("stellt aus einem alten Stand mit sechs Einträgen die fünf bleibenden Schalter wieder her", async () => {
    allOff(); set("analyseSavedState", [true, false, true, false, true, true]);
    const t = await toggles();
    t.toggleAnalyse();
    expect(main(t)).toEqual([true, false, true, false, true]);
  });

  it("verwirft einen alten Stand, in dem nur „Deprecated“ an war, und schaltet Struktur 2.0 ein", async () => {
    allOff(); set("analyseSavedState", [false, false, false, false, false, true]);
    const t = await toggles();
    t.toggleAnalyse();
    expect(main(t)).toEqual([true, false, false, false, false]);
  });

  it("schaltet alle Hauptschalter aus und wieder ein, Unterpunkte bleiben unberührt", async () => {
    set("showM5Analyse", true); set("showM5Pivots", true);
    const t = await toggles(), m5 = t.analysen[2];
    t.toggleAnalyse();
    expect(main(t)).toEqual([false, false, false, false, false]);
    expect([m5.pivots.value, m5.labels.map((l) => l.ref.value)]).toEqual([true, [true, true, true, true, true, true, false, false]]);
    t.toggleAnalyse();
    expect(main(t)).toEqual([true, false, false, true, false]);
  });
});

describe("AnalysePanel", () => {
  const render = async () => renderToString(createSSRApp((await import("../src/components/AnalysePanel.vue")).default));
  const button = (html, label, n = 0) => [...html.matchAll(/<button[^>]*>.*?<\/button>/gs)].map((m) => m[0])
    .filter((b) => b.replace(/<[^>]*>/g, "").trim() === label)[n];

  it("zeigt alle Unterpunkte ohne Aufklappen, nichts von Struktur 1.0", async () => {
    const html = await render();
    const labels = [...html.matchAll(/<button[^>]*>(.*?)<\/button>/gs)].map((m) => m[1].replace(/<[^>]*>/g, "").trim());
    expect(labels.slice(2)).toEqual(["Struktur 2.0",
      "H4 Analyse", "Pivots", "Swing-ZigZag", "Protected", "CHoCH", "Swing-BOS", "Trend-Highs/Lows",
      "H1 Analyse", "Pivots", "Swing-ZigZag", "Intern-ZigZag", "Protected", "CHoCH", "Swing-BOS", "Intern-BOS", "Trend-Highs/Lows", "LQ-Sweeps extern", "LQ-Sweeps intern",
      "M5 Analyse", "Pivots", "Swing-ZigZag", "Intern-ZigZag", "Protected", "CHoCH", "Swing-BOS", "Intern-BOS", "Trend-Highs/Lows", "LQ-Sweeps extern", "LQ-Sweeps intern", "DOBs",
      "M5-Ebenen (Bänder)"]);
    expect(html).not.toMatch(/Deprecated|▾/);
  });

  it("graut Unterpunkte aus, solange ihre Analyse aus ist", async () => {
    set("showH4Analyse", true);
    const html = await render();
    expect(button(html, "Pivots", 0)).not.toContain("disabled");
    expect(button(html, "Pivots", 1)).toContain("disabled");
    expect(button(html, "Pivots", 1)).toContain("Braucht H1 Analyse");
    expect(button(html, "M5-Ebenen (Bänder)")).not.toContain("disabled");
  });
});
