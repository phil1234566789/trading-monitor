// Kerzen der Struktur-2.0-Kette fürs Pane: ab dem festen Kettenstart (KETTEN_VON, derselbe wie im Lauf) bis jetzt, über den IndexedDB-Cache
// (fetchCandleRangeCached) und je Symbol im Speicher gehalten; der Verlauf darauf wird wie im Lauf einmal gebaut und je Stand nur gelesen (zu,
// kausal). Ein Replay-Schritt kostet so keinen Neuaufbau, nur eine neue Live-Kerze. Läuft im Worker (strukturKette.worker.js).
import { fetchArchivedRange, fetchInitialCandles } from "./forexCandles.js";
import { mergeCandles, fetchCandleRangeCached } from "./candleCache.js";
import { strukturKette, kettenStartSec, KETTEN_VON } from "./strukturKette.js";
import { DOB_LIVE_LOOKBACK_SEC } from "./chartTechnik/index.ts";
import { TRADE_SETUP_M5_CANDLE_COUNT } from "./priceChartConstants.js";

const BARS = Object.keys(KETTEN_VON);
// Live-Rest über das Archivende hinaus (forexCandles: Archiv + cTrader). ponytail: hinkt das Archiv mehr als 500 Kerzen hinterher, bleibt eine
// Lücke; dann den Rest bis zum Archivende über fetchCandles nachladen.
const REST = 500;

// DOB-Ausschnitt wie früher im DOB-Indikator: die letzten 2500 M5 vor dem Stand. Die M1 dazu reichen das Live-Fenster weiter zurück.
function dobFensterStart(m5, asOf) {
  let n = 0;
  while (n < m5.length && m5[n].time + 300 <= asOf) n++;
  return m5[Math.max(0, n - TRADE_SETUP_M5_CANDLE_COUNT)]?.time ?? asOf;
}

export async function lade(symbol, bar, vonSec, bisSec) {
  const [archiv, rest] = await Promise.all([fetchArchivedRange(symbol, bar, vonSec, bisSec), fetchInitialCandles(symbol, bar, REST, bisSec * 1000)]);
  return mergeCandles(archiv, rest).filter((c) => c.time >= vonSec && c.time <= bisSec);
}

// jetzt(): Sekunden, im Test fest.
export function strukturKetteLader({ jetzt = () => Math.floor(Date.now() / 1000) } = {}) {
  let mem = null; // { symbol, bis, rows: { bar: [...] }, laden, verlauf, zu, sessionsKey, m1: { von, bis } | null }

  // Lädt bis max(toSec, jetzt); ein laufender Abruf wird geteilt (Replay-Klicks während des Erstladens starten keinen zweiten).
  async function bisStand(m, symbol, toSec) {
    while (toSec > m.bis) {
      m.laden ??= (async () => {
        // Im Replay auch über toSec hinaus (zu liest nur Bekanntes); der Cache holt nur, was ihm fehlt (auch die zuletzt offene Kerze).
        const bis = Math.max(toSec, jetzt());
        try {
          // M1 nur weiterziehen, wenn sie bis zum bisherigen Ende reichen (live); parallel, damit die Pane-Sicht nicht auf sie wartet.
          const m1 = m.m1 && m.m1.bis >= m.bis ? m.m1 : null;
          const neu = await Promise.all([...BARS.map((bar) => fetchCandleRangeCached(lade, symbol, bar, kettenStartSec(bar), bis, jetzt())),
            ...(m1 ? [fetchCandleRangeCached(lade, symbol, "1m", m1.von, bis, jetzt())] : [])]);
          BARS.forEach((bar, i) => { m.rows[bar] = neu[i]; });
          if (m1) { m.rows["1m"] = neu[BARS.length]; m1.bis = bis; }
          m.bis = Math.max(m.bis, bis);
          m.neu = true; // nur Kerzen am Ende dazu: der DOB-Verlauf darf fortgeschrieben werden
        } finally { m.laden = null; }
      })();
      await m.laden;
    }
  }

  // M1 erst, wenn DOBs gefragt sind (Pane ohne DOBs lädt keine): ab Ausschnitt minus Live-Vorlauf bis Stand + 3 Tage (live bis jetzt), damit ein
  // Replay weit zurück nicht Monate an M1 holt. Neue M1 bauen den Verlauf neu (XAU ~5 s). Ein Rücksprung bis zu einem Tag lädt nicht nach,
  // der Ausschnitt beginnt dann so viel später (dobs). ponytail: Toleranz 1 Tag, Puffer 3 Tage fest.
  // imTrend (nur Menüpunkt DOBs der M5 Analyse): liegt der M5-Start im Ausschnitt, erst ab dort minus zweimal Live-Vorlauf (Rechenbeginn bis
  // zu einem Vorlauf vor dem Start, dessen Live-Fenster noch einen). Ohne Toleranz, sonst fehlten DOBs ab dem Start.
  async function m1Ab(m, symbol, asOf, imTrend) {
    const fenster = dobFensterStart(m.rows["5m"], asOf), ausschnitt = fenster - DOB_LIVE_LOOKBACK_SEC;
    const von = imTrend ? Math.max(ausschnitt, m.verlauf.dobAb(asOf, fenster) - 2 * DOB_LIVE_LOOKBACK_SEC) : ausschnitt;
    const toleranz = von > ausschnitt || m.m1?.abStart ? 0 : 86400;
    if (m.m1 && m.m1.von <= von + toleranz && m.m1.bis >= asOf) return;
    const bis = Math.min(m.bis, asOf + 3 * 86400);
    const rows = await fetchCandleRangeCached(lade, symbol, "1m", von, bis, jetzt());
    // Eine andere Anfrage (Indikator statt Menüpunkt) hat inzwischen mehr M1 geladen: nicht kürzen.
    if (m.m1 && m.m1.von <= von && m.m1.bis >= bis) return;
    m.rows["1m"] = rows;
    m.m1 = { von, bis, abStart: von > ausschnitt };
    m.verlauf = null; // andere M1: DOB-Verlauf von vorn
  }

  function baue(m, symbol, sessions) {
    // Sessions geändert (Sessions-Modal, Sync aus der DB): neu markieren wie vorher je Stand.
    const sessionsKey = JSON.stringify(sessions);
    if (sessionsKey !== m.sessionsKey) { m.verlauf = null; m.sessionsKey = sessionsKey; }
    if (m.verlauf && !m.neu) return;
    // Live je neue Kerze: neuer Verlauf, der DOB-Teil übernimmt aber die fertigen Schlüsse des alten (Mainchat: nur neue M5-Schlüsse rechnen).
    m.verlauf = strukturKette({ symbol, candles: m.rows, sessions, dobVorher: m.verlauf?.dobFortsetzung?.() });
    m.neu = false; m.zu = null;
  }

  // sessions: die Sessions des Instruments (wie markIgnored im Chart). Liefert die Kette zum Stand toSec, wie tradeSetup3Suche().kette(toSec).
  // dob: null = DOB-Schalter aus, vorhandene M1 fallen weg (kein M1-Abruf mehr); { asOf, laden, imTrend } = an, laden: M1 für
  // dobs(asOf, { imTrend }) holen, sonst nur behalten (die Pane-Sicht wartet nicht auf den M1-Abruf).
  async function kette(symbol, toSec, sessions, dob = null) {
    if (mem?.symbol !== symbol) mem = { symbol, bis: -Infinity, rows: {}, laden: null, verlauf: null, sessionsKey: null, m1: null };
    const m = mem;
    await bisStand(m, symbol, toSec);
    if (mem !== m) return null; // Symbol inzwischen gewechselt
    if (!dob && m.m1) { m.m1 = null; delete m.rows["1m"]; m.verlauf = null; }
    baue(m, symbol, sessions); // vor den M1: der M5-Start bestimmt ihren Abruf
    if (dob?.laden) {
      await m1Ab(m, symbol, dob.asOf, dob.imTrend);
      if (mem !== m) return null;
      baue(m, symbol, sessions);
    }
    // Live fragt jeder Refresh (asOf = jetzt) denselben Stand; zu kostet am Jahresende ~0,25 s.
    if (m.zu?.toSec !== toSec) m.zu = { toSec, sicht: m.verlauf.zu(toSec) };
    return m.zu.sicht;
  }

  // DOBs der M5-Analyse zum Stand asOf (dobStand, kausal), im Ausschnitt der letzten 2500 M5; coverage wie im DOB-Pin.
  // imTrend: dobStandImTrend (Menüpunkt DOBs der M5 Analyse, ab dem M5-Start) statt dobStand (DOB-Indikator).
  function dobs(asOf, { imTrend = false } = {}) {
    const m = mem;
    if (!m?.verlauf?.dobStand) return null;
    // Vor M1-Start + Vorlauf fehlt dem Live-Fenster ein Teil seiner M1.
    const von = Math.max(dobFensterStart(m.rows["5m"], asOf), m.m1.von + DOB_LIVE_LOOKBACK_SEC);
    const ab = imTrend ? m.verlauf.dobAb(asOf, von) : von;
    const bounds = (rows, dauer) => { const r = rows.filter((c) => c.time >= ab && c.time + dauer <= asOf);
      return { from: r[0]?.time ?? null, through: r.length ? r.at(-1).time + dauer : null, count: r.length }; };
    return { asOf, pairs: imTrend ? m.verlauf.dobStandImTrend(asOf, { von }).map((e) => e.pair)
      : m.verlauf.dobStand(asOf).map((e) => e.pair).filter((p) => p.recognizedAt >= von),
      coverage: { source: "native-fxcm-bid", m5: bounds(m.rows["5m"], 300), m1: bounds(m.rows["1m"], 60) } };
  }
  return { kette, dobs };
}
