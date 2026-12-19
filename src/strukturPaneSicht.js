// Was Pane und H4/H1/M5 Analyse aus der Kette lesen, im Worker gerechnet: die ganze zu-Sicht (XAU ~4,7 MB) brauchte beim Chartstart
// Sekunden bis in den Hauptthread. levels behält die Form der Kette für analysePivots/chartPivots (lesen nur pivots und sec).
import { strukturAnalyse, strukturBos, internBos, internRanges, swingRanges, m5Suchrichtung, buildPaneRows, PANE_ROWS } from "./chartTechnik/index.ts";

export function strukturPaneSicht(chain, { asOf, from }) {
  const je = (f) => Object.fromEntries(PANE_ROWS.map((tf) => [tf, f(tf)]));
  const voll = je((tf) => strukturAnalyse(chain, { tf, asOf, mitIntern: tf !== "4H" }));
  return {
    levels: je((tf) => ({ sec: chain.levels[tf].sec, pivots: chain.levels[tf].pivots })),
    // Interne LQ-Sweeps neben der Analyse, damit analyse dieselbe bleibt, die Setups und Läufe lesen.
    analyse: je((tf) => { const { lsIntern, ...analyse } = voll[tf]; return analyse; }),
    lsIntern: je((tf) => voll[tf].lsIntern ?? []),
    bos: je((tf) => strukturBos(chain, { tf, asOf })),
    internBos: je((tf) => internBos(chain, { tf, asOf })),
    swingRanges: je((tf) => swingRanges(chain, { tf, asOf })),
    internRanges: je((tf) => internRanges(chain, { tf, asOf })),
    suche: m5Suchrichtung(chain, { asOf }),
    rows: buildPaneRows(chain, { asOf, from }),
  };
}
