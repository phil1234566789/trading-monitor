import { computed } from "vue";
import { useLocalStorageRef } from "./useLocalStorageRef.js";
import { toggleIndicatorGroup } from "../indicatorGroupToggle.js";

const lsEnde = (tf) => (tf === "M5" ? "mit LS-Reaktion IN, bis ihr Sweep-Extrem bricht" : "solange das Level hält");

// Schalter der Analyse-Ebenen (AnalysePanel.vue), gelesen von Chart.vue (Zeichnung) und vom Panel. Ein Ref je localStorage-Schlüssel
// (useLocalStorageRef), deshalb sehen beide Aufrufer denselben Stand.
export function useAnalyseToggles() {
  // Struktur 2.0 Phasen-Pane (4H/1H/M5) unter dem Chart, siehe usePriceChartStructure2.js.
  const showStructure2 = useLocalStorageRef("showStructure2", true);
  // H4/H1/M5 Analyse: OB-Retest, Sweep, Kind-Retest (nicht auf M5) und Targets/POIs auf der 4H-, 1H- bzw. M5-Ebene von Struktur 2.0 (h4Analyse.js).
  // Unter-Toggles wirken nur mit ihr: Pivots der Ebene, swing-/intern-zickzack, drei Beschriftungen und die BOS-Strecken.
  // Intern-Zickzack nur auf Ebenen mit intern-Struktur (1H/M5); sein Default übernimmt den Stand des früheren gemeinsamen ZigZag-Toggles.
  const analysen = [["H4", "4H"], ["H1", "1H"], ["M5", "M5"]].map(([p, tf]) => {
    const swingZigzag = useLocalStorageRef(`show${p}SwingZigzag`, false, { legacyKey: `show${p}Zigzag` });
    const swingBos = useLocalStorageRef(`show${p}SwingBos`, true, { legacyKey: `show${p}Bos` });
    return {
      name: `${p} Analyse`, tf, on: useLocalStorageRef(`show${p}Analyse`, false),
      pivots: useLocalStorageRef(`show${p}Pivots`, false), swingZigzag,
      internZigzag: tf === "4H" ? null : useLocalStorageRef(`show${p}InternZigzag`, swingZigzag.value),
      labels: [
        { key: "protected", label: "Protected", ref: useLocalStorageRef(`show${p}Protected`, true), title: "Protected-Beschriftung" },
        { key: "choch", label: "CHoCH", ref: useLocalStorageRef(`show${p}Choch`, true), title: "CHoCH-Beschriftung" },
        { key: "bos", label: "Swing-BOS", ref: swingBos, title: "Swing-BOS-Strecken (gebrochenes Pivot bis zur Bruchkerze)" },
        ...(tf === "4H" ? [] : [{ key: "internBos", label: "Intern-BOS", ref: useLocalStorageRef(`show${p}InternBos`, swingBos.value), title: "Intern-BOS-Strecken des intern-zickzacks (blasser)" }]),
        { key: "trend", label: "Trend-Highs/Lows", ref: useLocalStorageRef(`show${p}Trend`, true), title: "Beschriftung Uptrend/Downtrend .high/.low" },
        ...(tf === "4H" ? [] : [
          { key: "lqSweepsExtern", label: "LQ-Sweeps extern", ref: useLocalStorageRef(`show${p}LqSweepsExtern`, true, { legacyKey: `show${p}LqSweeps` }),
            title: `Geholte ${tf}-Pivots des Swing-ZigZag, ${lsEnde(tf)}` },
          { key: "lqSweepsIntern", label: "LQ-Sweeps intern", ref: useLocalStorageRef(`show${p}LqSweepsIntern`, false),
            title: `Geholte ${tf}-Pivots abseits des Swing-ZigZag, ${lsEnde(tf)}. Ohne Wirkung auf Targets, Setups und Alarme` },
        ]),
        ...(tf === "M5" ? [{ key: "dobs", label: "DOBs", ref: useLocalStorageRef("showM5Dobs", false), title: "DOBs der M5-Analyse (dieselben wie der DOB-Indikator), im Replay ab ihrer Erkennung" }] : []),
      ],
    };
  });
  const strukturAnalysen = computed(() => Object.fromEntries(analysen.map((a) => [a.tf, {
    on: a.on.value, pivots: a.on.value && a.pivots.value, swingZigzag: a.swingZigzag.value, internZigzag: !!a.internZigzag?.value,
    sicht: Object.fromEntries(a.labels.map((t) => [t.key, t.ref.value])),
  }])));
  // localStorage-Key showTs11Levels: Persistierter Wert aus der TS1.1-Zeit, bewusst nicht umbenannt (Altzeilen/Links/Toggles), Baustein heißt LS-Reaktion.
  const showLsReactionLevels = useLocalStorageRef("showTs11Levels", false);

  // „Alle“: schaltet nur die Hauptschalter, die Unterpunkte behalten ihren Stand.
  const mainRefs = [showStructure2, ...analysen.map((a) => a.on), showLsReactionLevels];
  const analyseActive = computed(() => mainRefs.some((r) => r.value));
  const savedState = useLocalStorageRef("analyseSavedState", null);
  // Snapshot ist nach Index gespeichert und kann hinten noch den Struktur-1.0-Schalter tragen. War nur der an, gäbe es nichts
  // wiederherzustellen und „Alle“ täte beim ersten Klick scheinbar nichts.
  if (savedState.value?.length > mainRefs.length) {
    const kept = savedState.value.slice(0, mainRefs.length);
    savedState.value = kept.some(Boolean) ? kept : null;
  }
  function toggleAnalyse() {
    if (!toggleIndicatorGroup(mainRefs, savedState)) showStructure2.value = true;
  }
  return { showStructure2, analysen, strukturAnalysen, showLsReactionLevels, analyseActive, toggleAnalyse };
}
