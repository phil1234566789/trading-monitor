// Struktur-2.0-Kette des Panes außerhalb des Hauptthreads: Laden über den IndexedDB-Cache und Bau des Verlaufs (XAU 13.12. ~0,7 s) blockierten
// sonst bei jeder neuen Live-Kerze den Chart. Der Lader bleibt zwischen Aufrufen stehen (stateful); zurück geht nur die Pane-Sicht (strukturPaneSicht).
import { strukturKetteLader } from "./strukturKetteLaden.js";
import { strukturPaneSicht } from "./strukturPaneSicht.js";

const lader = strukturKetteLader();
let neuste = null;
self.onmessage = async ({ data }) => {
  const key = JSON.stringify(data);
  neuste = key;
  try {
    const chain = await lader.kette(data.symbol, data.toSec, data.sessions);
    // Beim Chartstart kommen viele Refreshes, während der Verlauf noch gebaut wird; der Client wartet nur auf den neuesten. Erst die
    // wartenden Nachrichten einsortieren (setTimeout), sonst rechnet bei fertiger Kette jede überholte Anfrage ihre Sicht.
    await new Promise((r) => setTimeout(r, 0));
    if (key !== neuste) return;
    self.postMessage({ key, result: chain && strukturPaneSicht(chain, { asOf: data.asOf, from: data.from }) });
  } catch (error) { self.postMessage({ key, error: error.message }); }
};
