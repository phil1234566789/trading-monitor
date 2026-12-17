// Kerzen der Struktur-2.0-Kette fürs Pane: ab dem festen Kettenstart (KETTEN_VON, derselbe wie im Lauf) bis jetzt, über den IndexedDB-Cache
// (fetchCandleRangeCached) und je Symbol im Speicher gehalten; der Verlauf darauf wird wie im Lauf einmal gebaut und je Stand nur gelesen (zu,
// kausal). Ein Replay-Schritt kostet so keinen Neuaufbau, nur eine neue Live-Kerze. Läuft im Worker (strukturKette.worker.js).
import { fetchArchivedRange, fetchInitialCandles } from "./forexCandles.js";
import { mergeCandles, fetchCandleRangeCached } from "./candleCache.js";
import { strukturKette, kettenStartSec, KETTEN_VON } from "./strukturKette.js";

const BARS = Object.keys(KETTEN_VON);
// Live-Rest über das Archivende hinaus (forexCandles: Archiv + cTrader). ponytail: hinkt das Archiv mehr als 500 Kerzen hinterher, bleibt eine
// Lücke; dann den Rest bis zum Archivende über fetchCandles nachladen.
const REST = 500;

async function lade(symbol, bar, vonSec, bisSec) {
  const [archiv, rest] = await Promise.all([fetchArchivedRange(symbol, bar, vonSec, bisSec), fetchInitialCandles(symbol, bar, REST, bisSec * 1000)]);
  return mergeCandles(archiv, rest).filter((c) => c.time >= vonSec && c.time <= bisSec);
}

// jetzt(): Sekunden, im Test fest.
export function strukturKetteLader({ jetzt = () => Math.floor(Date.now() / 1000) } = {}) {
  let mem = null; // { symbol, bis, rows: { bar: [...] }, laden, verlauf, zu, sessionsKey }

  // Lädt bis max(toSec, jetzt); ein laufender Abruf wird geteilt (Replay-Klicks während des Erstladens starten keinen zweiten).
  async function bisStand(m, symbol, toSec) {
    while (toSec > m.bis) {
      m.laden ??= (async () => {
        // Im Replay auch über toSec hinaus (zu liest nur Bekanntes); der Cache holt nur, was ihm fehlt (auch die zuletzt offene Kerze).
        const bis = Math.max(toSec, jetzt());
        try {
          const neu = await Promise.all(BARS.map((bar) => fetchCandleRangeCached(lade, symbol, bar, kettenStartSec(bar), bis, jetzt())));
          BARS.forEach((bar, i) => { m.rows[bar] = neu[i]; });
          m.bis = Math.max(m.bis, bis);
          m.verlauf = null;
        } finally { m.laden = null; }
      })();
      await m.laden;
    }
  }

  // sessions: die Sessions des Instruments (wie markIgnored im Chart). Liefert die Kette zum Stand toSec, wie tradeSetup3Suche().kette(toSec).
  async function kette(symbol, toSec, sessions) {
    if (mem?.symbol !== symbol) mem = { symbol, bis: -Infinity, rows: {}, laden: null, verlauf: null, sessionsKey: null };
    const m = mem;
    await bisStand(m, symbol, toSec);
    if (mem !== m) return null; // Symbol inzwischen gewechselt
    // Sessions geändert (Sessions-Modal, Sync aus der DB): neu markieren wie vorher je Stand.
    const sessionsKey = JSON.stringify(sessions);
    if (sessionsKey !== m.sessionsKey) { m.verlauf = null; m.sessionsKey = sessionsKey; }
    if (!m.verlauf) { m.verlauf = strukturKette({ symbol, candles: m.rows, sessions }); m.zu = null; }
    // Live fragt jeder Refresh (asOf = jetzt) denselben Stand; zu kostet am Jahresende ~0,25 s.
    if (m.zu?.toSec !== toSec) m.zu = { toSec, sicht: m.verlauf.zu(toSec) };
    return m.zu.sicht;
  }
  return { kette };
}
