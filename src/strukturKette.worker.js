// Struktur-2.0-Kette des Panes außerhalb des Hauptthreads: Laden über den IndexedDB-Cache und Bau des Verlaufs (XAU 13.12. ~0,7 s) blockierten
// sonst bei jeder neuen Live-Kerze den Chart. Der Lader bleibt zwischen Aufrufen stehen (stateful), je Stand geht nur die zu-Sicht zurück.
import { strukturKetteLader } from "./strukturKetteLaden.js";

const lader = strukturKetteLader();
self.onmessage = async ({ data }) => {
  const key = JSON.stringify(data);
  try { self.postMessage({ key, result: await lader.kette(data.symbol, data.toSec, data.sessions) }); }
  catch (error) { self.postMessage({ key, error: error.message }); }
};
