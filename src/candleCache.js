import { barSecondsFor } from "./timeframes.js";
import {addCandleCoverage,candleCoverageAt} from './candleCacheCoverage.js';

// Kerzen-Cache in IndexedDB (siehe Chat 2026-07-20: "cTrader ist das allerteuerste" + "TF-Wechsel
// ist sehr laggy") — abgeschlossene Kerzen ändern sich nie wieder, also lohnt es sich, sie über
// Reloads/TF-Wechsel/zweite Tabs hinweg zu behalten statt bei jedem Laden komplett neu von
// cTrader zu holen. Nur der potenziell neue/noch offene Teil wird frisch geholt, der Rest kommt
// aus dem Cache (siehe fetchCandlesCached) — funktioniert sowohl im Live-Modus (Delta seit dem
// letzten Fetch) als auch im Replay-Modus (fixer Zeitpunkt in der Vergangenheit, oft komplett aus
// dem Cache bedienbar, siehe unten — Default-Zustand der App ist Replay AN, siehe Chart.vue).
// Bewusst KEIN Ablauf/keine Obergrenze für echte Historie (siehe Chat: "keine Obergrenze bauen") —
// nur ein Sanity-Cap gegen einen Bug (z.B. eine Merge-Schleife, die nie terminiert), der den Cache
// unbegrenzt volllaufen lassen würde.

const DB_NAME = "trading-monitor-candles";
// 3 (Bug-Report Philip 2026-07-21, zweite Runde: derselbe "Kerzen hören zu früh auf"-Effekt, jetzt
// durch den cTrader-Off-by-one statt den Nachkomma-count verursacht, siehe replayFetchToMs in
// chartTimeUtils.js + safeCompleteUpTo unten) — IndexedDB übersteht einen Browser-Reload, ein
// reiner Code-Fix räumt einen schon kaputt geschriebenen completeUpTo-Stand also NICHT auf. Noch
// ein Versions-Bump für den JETZT schon poisoned Cache; safeCompleteUpTo verhindert ab hier, dass
// dieselbe Bug-Klasse nochmal einen DAUERHAFTEN (reload-festen) Schaden anrichtet.
//
// 4 (2026-08-03: Forex-Datenquelle zurück von Twelve Data zu cTrader, siehe poi-watcher/forex-
// candles) — der Cache-Key ist nur `symbol:bar`, nicht datenquellenabhängig. Für jeden Replay-
// Zeitpunkt, der schon mal unter Twelve Data geladen/gecacht wurde, würde `completeUpTo` sonst
// weiterhin einen Cache-Hit melden und die alten (geglätteten, docht-armen) Twelve-Data-Kerzen
// ausliefern statt neu von cTrader zu fetchen — unsichtbar, da kein Fehler, nur falsche Daten.
// Kein gezielteres Invalidieren (z.B. nur GBPUSD/EURUSD-Keys) nötig — ein einmaliger Full-Wipe
// trifft auch BTC/OKX, ist dort aber nur ein günstiger, harmloser Neu-Fetch.
//
// 5 (2026-08-09: forex_candles-Archiv + DB-first fetchInitialCandles/fetchOlderCandles, siehe
// forexCandles.js) — derselbe Poisoning-Mechanismus wie bei Version 3, nur eine andere Ursache:
// ein Pagination-Bug (Supabase/PostgREST kappt eine Response serverseitig bei ~1000 Zeilen,
// unabhängig vom angefragten .limit()/.range()) lieferte für größere Requests (Replay-Sprünge mit
// Lookahead, TF-Wechsel) ein KOMPLETT falsches Zeitfenster zurück (Bug-Report Philip: GBPUSD-M5-
// Replay auf 08.07. zeigte fast keine Kerzen). Der fehlerhafte Fetch wurde dabei ganz normal als
// "vollständig bis effectiveEndSec" gecacht (safeCompleteUpTo sieht keinen Fehler, nur falsche
// Daten) — ein reiner Code-Fix räumt einen schon so vergifteten Cache-Eintrag nicht auf, siehe
// Kommentar zu Version 3.
//
// 6 (2026-08-10: MAX_LOOKAHEAD_BARS-Deckelung, siehe fetchCandlesCached unten) — wieder derselbe
// Poisoning-Mechanismus: ein GBPUSD-M1-Replay-Fetch VOR diesem Fix bekam Kerzen aus einem falschen
// (zu weit in der Zukunft liegenden) Zeitfenster zurück, safeCompleteUpTo markierte das trotzdem
// als "vollständig" — ein bereits so vergifteter M1-Cache-Eintrag würde ohne den Versions-Bump
// weiterhin fälschlich als Treffer durchgehen, obwohl der Fetch selbst jetzt repariert ist.
//
// 7 (2026-08-10, zweiter Fund am selben Tag: fetchInitialCandles überspringt den Live-Fetch NICHT
// mehr, nur weil das Archiv genug Zeilen hat, siehe forexCandles.js) — Bug-Report Philip: GBPUSD
// im Live-Modus blieb am Freitag-Marktschluss hängen, obwohl am Montag längst neue Kerzen da waren,
// weil `forex_candles` seit dem einmaligen Backfill nicht weiterwächst und der alte Code das nie
// gegen "jetzt" geprüft hat. Derselbe Poisoning-Mechanismus wie bei Version 3/5/6: ein VOR diesem
// Fix geladener Live-Cache-Eintrag wurde trotz fehlender aktueller Kerzen als "vollständig"
// markiert.
//
// 8 (2026-08-18: fetchCandlesCached-Delta-Zweig lässt keine Lücke zwischen `cached` und `fresh`
// mehr klaglos stehen, siehe Kommentar dort) — Bug-Report Philip: EURUSD-Live-Chart zeigte eine
// ~16h-Lücke exakt an der Nahtstelle zwischen einem alten, disconnected `cached`-Stand und einem
// zu knapp gedeckelten Delta-Fetch. Derselbe Poisoning-Mechanismus wie bei Version 3/5/6/7: ein VOR
// diesem Fix geschriebener Cache-Eintrag enthält die Lücke bereits fest im Array, ein reiner
// Code-Fix räumt das nicht auf.
//
// 9 (2026-08-23: mergeCandles verwirft keine gecachten Kerzen mehr, nur weil sie chronologisch
// INNERHALB von fresh's eigenem Fenster liegen, siehe Kommentar dort) — Bug-Report Philip: GBPUSD
// 1H zeigte eine 12-Tage-Lücke (07.08.–19.08.) mitten in der Historie, obwohl das Archiv für genau
// diesen Zeitraum lückenlos Kerzen hat. Die alte before/after-Grenzfilterung verwarf jede gecachte
// Kerze im Zeitfenster von `fresh`, in der impliziten Annahme, `fresh` decke sein eigenes Fenster
// selbst lückenlos ab — hatte der zugrundeliegende Live-Fetch dort selbst eine interne Lücke,
// verschwand die eigentlich schon korrekt gecachte alte Kerze trotzdem, nichts füllte sie wieder
// auf. Derselbe Poisoning-Mechanismus wie bei Version 3/5/6/7/8: ein VOR diesem Fix geschriebener
// Cache-Eintrag hat die Lücke bereits fest im Array, ein reiner Code-Fix räumt das nicht auf.
// Quellenwechsel: cTrader-Kerzen dürfen nicht im FXCM-Cache weiterleben.
// Alte, aus getrennten Ladefenstern zusammengesetzte Bestände können ganze Monate auslassen.
// Gold-Testfenster und Wochenend-Platzhalter dürfen nicht im vollständigen Archivcache weiterleben.
// v14 behält v13-Kerzen; ohne Abrufintervalle gelten alte Vollständigkeitsclaims nicht mehr.
// v16 verwirft nur EURUSD-Pilot-Caches, damit das wiederhergestellte FXCM-Archiv neu geladen wird.
// v17/v18: Gold-M3 bzw. Gold-M15 wurden bisher als leeres, vollständig gelesenes Archiv gespeichert.
const DB_VERSION = 18;
const STORE_NAME = "candles";

// Rein defensiv, KEINE reguläre Obergrenze (siehe oben) — 500k Kerzen sind selbst auf M1 fast ein
// Jahr durchgehend Handel; jenseits davon ist mit Sicherheit ein Bug am Werk, kein legitimer Fall.
const SANITY_MAX_CANDLES = 500_000;

// Deckelt, wie viele Lookahead-Kerzen aus REPLAY_LOOKAHEAD_SEC (einer festen Sekundenzahl, siehe
// timeframes.js) für ein einzelnes Timeframe berechnet werden dürfen — siehe fetchCandlesCached
// unten für den Bug, den das verhindert (M1-Replay: 12.500 statt der beabsichtigten 2.500
// Lookahead-Kerzen, weit über das hinaus, was ein Live-Fetch in einem Request liefern kann).
// 2500 = REPLAY_LOOKAHEAD_SEC's eigener Kalibrierungswert für M5 (siehe dort) — bei 5m ändert der
// Cap dadurch nichts, nur feinere Timeframes (M1/M3) werden gebremst.
const MAX_LOOKAHEAD_BARS = 2500;

let dbPromise = null;
function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    let blocked=false;
    // Idempotent statt einem einmaligen nackten createObjectStore — ein KÜNFTIGER Versions-Bump
    // (z.B. für einen ähnlichen Reset) liefe sonst gegen einen schon existierenden Store und würde
    // mit "object store already exists" crashen, weil IndexedDB den Store aus der alten Version
    // in die Upgrade-Transaktion mitnimmt, bevor createObjectStore erneut versucht wird.
    req.onupgradeneeded = event => {
      const db = req.result;
      if(event.oldVersion>=13){
        const store = req.transaction.objectStore(STORE_NAME);
        if (event.oldVersion < 16) store.delete(IDBKeyRange.bound("EURUSD:", "EURUSD:\uffff"));
        store.delete('XAUUSD:1m');
        store.delete('XAUUSD:3m');
        store.delete('XAUUSD:15m');
        return;
      }
      if (db.objectStoreNames.contains(STORE_NAME)) db.deleteObjectStore(STORE_NAME);
      db.createObjectStore(STORE_NAME, { keyPath: "key" });
    };
    // Ein alter Tab darf das Laden nicht auf unbestimmte Zeit vor dem Archivabruf anhalten.
    req.onblocked=()=>{blocked=true;reject(new Error('Kerzen-Cache-Upgrade durch anderen Tab blockiert.'));};
    req.onsuccess = () => {
      const db=req.result;
      if(blocked){db.close();return;}
      db.onversionchange=()=>db.close();
      resolve(db);
    };
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function cacheKey(symbol, bar) {
  return `${symbol}:${bar}`;
}

// Liefert { candles, completeUpTo } für symbol+bar (candles: [], completeUpTo: null wenn noch
// nichts gecacht ist). completeUpTo siehe cachedCandlesUpTo unten. Wirft nie — IndexedDB kann
// selten fehlschlagen (privater Modus, Quota, deaktiviert); die App läuft dann einfach ohne Cache
// weiter, genau wie vorher.
export async function getCachedCandles(symbol, bar) {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(cacheKey(symbol, bar));
      req.onsuccess = () => resolve({ candles: req.result?.candles ?? [], completeUpTo: req.result?.completeUpTo ?? null,
        coverage: req.result?.coverage ?? [] });
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.error("Kerzen-Cache lesen fehlgeschlagen:", err);
    return { candles: [], completeUpTo: null, coverage: [] };
  }
}

async function setCachedCandles(symbol, bar, candles, completeUpTo,coverage) {
  try {
    if (candles.length > SANITY_MAX_CANDLES) {
      console.error(
        `Kerzen-Cache: ${candles.length} Kerzen für ${cacheKey(symbol, bar)} — weit über dem Sanity-Limit ` +
          `(${SANITY_MAX_CANDLES}), Schreiben übersprungen (vermutlich ein Bug statt echter Historie).`,
      );
      return;
    }
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put({ key: cacheKey(symbol, bar), candles, completeUpTo,coverage });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.error("Kerzen-Cache schreiben fehlgeschlagen:", err);
  }
}

// Vereinigt zwei Kerzen-Arrays (älteste zuerst): `fresh` ist für seinen eigenen Zeitbereich
// [ersteFresh, letzteFresh] immer die Wahrheit (frisch geholt), `cached`-Kerzen STRIKT davor oder
// STRIKT danach bleiben unangetastet erhalten. Bewusst kein simples "alles ab erster frischer Kerze
// ersetzen" (das würde bereits gecachte NEUERE Daten wegwerfen, wenn `fresh` z.B. ein Replay-Fetch
// weit in der Vergangenheit ist, während der Cache schon aktuellere Live-Daten enthält) — die
// Vereinigung hier ist in jede Richtung sicher. Kann dabei bewusst eine LÜCKE zwischen `before` und
// `fresh` (oder `fresh` und `after`) stehen lassen, wenn `fresh` nicht direkt anschließt (siehe
// cachedCandlesUpTo unten, wieso das für den Cache-Hit-Check kein Problem mehr ist).
// Bug-Report Philip 2026-08-23: GBPUSD 1H zeigte eine 12-Tage-Lücke (07.08.–19.08.) mitten in der
// geladenen Historie, obwohl das Archiv für genau diesen Zeitraum lückenlos Kerzen hat. Ursache:
// die vorherige Version filterte `before`/`after` per Zeit-GRENZE (c.time < freshStart /
// c.time > freshEnd) und verwarf damit JEDE gecachte Kerze innerhalb von [freshStart, freshEnd] —
// unter der impliziten Annahme, `fresh` decke sein eigenes Fenster lückenlos ab. Hatte der
// zugrundeliegende Live-Fetch selbst eine interne Lücke in diesem Fenster (Ursache dafür separat,
// nicht hier), verschwand die an der Stelle bereits korrekt gecachte alte Kerze trotzdem — nichts
// füllte die Lücke wieder auf. Jetzt stattdessen ein Merge nach Zeitstempel: `fresh` überschreibt
// bei echten Duplikaten (frischer Stand gewinnt, unverändertes Verhalten), aber eine gecachte
// Kerze, die in `fresh` schlicht NICHT vorkommt, bleibt erhalten statt kommentarlos zu
// verschwinden. Eine Lücke GENAU an der Naht zwischen before/fresh (oder fresh/after) bleibt
// weiterhin möglich. Die Abrufintervalle verhindern, dass sie als gelesener Zeitraum gelten.
export function mergeCandles(cached, fresh) {
  if (fresh.length === 0) return cached;
  if (cached.length === 0) return fresh;
  const byTime = new Map(cached.map((c) => [c.time, c]));
  for (const c of fresh) byTime.set(c.time, c);
  return [...byTime.values()].sort((a, b) => a.time - b.time);
}

// Kern-Entscheidung für den Replay-Cache-Hit (toMs gesetzt): liefert die letzten `targetCount`
// gecachten Kerzen bis effectiveEndSec zurück, wenn wir schon einmal ERFOLGREICH bis mindestens
// effectiveEndSec gefetcht haben (completeUpTo, siehe fetchCandlesCached) — sonst null (dann muss
// fetchCandlesCached frisch fetchen). Als eigene, reine Funktion ausgelagert (statt inline in
// fetchCandlesCached), damit sich das ohne echtes IndexedDB testen lässt.
//
// completeUpTo statt eines Gap-Toleranz-Heuristik (frühere Version, siehe Git-History) — die hatte
// zwei Bugs in entgegengesetzte Richtungen:
// 1. (Bug-Report Philip: M5-Replay auf 08.07. gestellt, Chart zeigte trotzdem nur bis 02.07.) Ein
//    Toleranz-Fenster, das groß genug ist für ein Wochenende (~60h), ist zwangsläufig AUCH groß
//    genug, um ein völlig unrelated, viel älteres Cache-Fenster (z.B. von einem alten Replay-Test)
//    fälschlich als "nah genug" durchzuwinken, wenn mergeCandles zwischen zwei disjunkten Fenstern
//    eine mehrtägige Lücke stehen gelassen hat.
// 2. (Bug-Report Philip: "+1 Kerze" im M5-Replay zeigt keine neue Kerze) Umgekehrt ist selbst eine
//    einzelne, gerade erst freigeschaltete Kerze (5 Minuten Lücke zum letzten gecachten Stand, weil
//    sie schlicht noch nicht gefetcht wurde) locker innerhalb jeder wochenend-tauglichen Toleranz —
//    der Cache wurde also fälschlich als "reicht schon" gewertet, obwohl die neue Kerze fehlte.
// completeUpTo umgeht beide Fälle: es wird NUR nach einem echten, erfolgreichen Replay-Fetch auf
// dessen effectiveEndSec gesetzt (siehe fetchCandlesCached) — cTrader liefert für so einen Fetch
// IMMER die tatsächlichen, autoritativen Kerzen bis genau zu diesem Zeitpunkt (Wochenend-Lücken
// darin sind einfach echte Marktschließzeiten, kein Cache-Problem). Ein späterer Request für einen
// SPÄTEREN Zeitpunkt (wie beim "+1 Kerze"-Klick) liegt dann automatisch über completeUpTo und
// erzwingt korrekt einen neuen Fetch.
//
// lookaheadSec: ein Cache-Hit schneidet den Rückgabewert früher IMMER hart bei effectiveEndSec ab
// — der Lookahead-Puffer, den der ORIGINALE volle Fetch (siehe fetchCandlesCached unten) über
// effectiveEndSec hinaus mitgeholt und mitgecacht hat, lag zwar noch in `cached`, wurde hier aber
// weggeschnitten. Für PriceChart.vue:nextReplayTime() (liest direkt aus dem von hier
// zurückgegebenen allCandles) sah das dann bei jedem zweiten "+1 Kerze"-Klick so aus, als gäbe es
// keine geladene Kerze mehr nach dem aktuellen Replay-Stand — der Fallback dort fragt daraufhin
// Kerzen bis 7 Tage in der (Replay-)Zukunft an, was bei einem `after` von vor real "jetzt" real in
// der Zukunft liegt und deshalb einfach die neuesten ECHTEN Kerzen zurückbekommt, weit jenseits des
// Replay-Zeitpunkts (Bug-Report Philip 2026-07-29: "+1 Kerze" springt nach ein paar Klicks
// unvermittelt auf den echten aktuellen Zeitpunkt). Hängt deshalb hier zusätzlich zur
// Historie noch den bereits gecachten Lookahead an (begrenzt durch completeUpTo — weiter kann
// auch ein Cache-Hit nicht garantiert vollständig sein).
export function cachedCandlesUpTo(cached, completeUpTo, effectiveEndSec, targetCount, lookaheadSec = 0,coverage) {
  if (completeUpTo == null || effectiveEndSec > completeUpTo) return null;
  const range=coverage&&candleCoverageAt(coverage,effectiveEndSec);
  if(coverage&&!range)return null;
  const upToEnd = cached.filter((c) => c.time <= effectiveEndSec);
  if (upToEnd.length < targetCount) return null;
  const history = upToEnd.slice(-targetCount);
  if(range&&history[0].time<range.from)return null;
  if (hasLargeCandleGap(history)) return null;
  if (lookaheadSec <= 0) return history;
  const lookaheadEnd = Math.min(effectiveEndSec + lookaheadSec, range?.to ?? completeUpTo);
  const lookahead = cached.filter((c) => c.time > effectiveEndSec && c.time <= lookaheadEnd);
  const result = history.concat(lookahead);
  return hasLargeCandleGap(result) ? null : result;
}

// Ersetzt einen vollen fetchFn(symbol, bar, count, toMs)-Aufruf (siehe forexCandles.js):
// liefert `targetCount` Kerzen für symbol+bar bis toMs (bzw. bis
// "jetzt", wenn toMs null ist) — holt dabei aber nur, was seit dem letzten Cache-Stand fehlt:
//
// - Replay (toMs gesetzt) UND wir haben schon einmal erfolgreich bis mindestens diesen Zeitpunkt
//   gefetcht (completeUpTo, siehe cachedCandlesUpTo) UND haben genug Tiefe -> KEIN Fetch, komplett
//   aus dem Cache (der häufigste Fall beim TF-Wechsel während eines Replays, siehe Chat:
//   "TF-Wechsel ist sehr laggy" — Replay ist der App-Default, siehe Chart.vue: replayActive
//   Default true).
// - Live (toMs null) UND schon was gecacht -> nur der Teil seit der letzten gecachten Kerze wird
//   frisch geholt (Delta), Rest aus dem Cache. completeUpTo bleibt hier bewusst unangetastet (siehe
//   unten) — der Delta-Fetch deckt bei einer sehr alten Cache-Lücke ggf. nicht bis zur letzten
//   gecachten Kerze zurück und würde sonst fälschlich Vollständigkeit über eine neu entstandene
//   Lücke hinweg behaupten.
// - Sonst (nichts gecacht, oder Cache reicht nicht tief/weit genug zurück) -> voller Fetch wie
//   bisher, Ergebnis wird für künftige Aufrufe gecacht.
// lookaheadSec (nur im Replay-Fall, toMs gesetzt): holt beim tatsächlichen Fetch nicht nur bis
// effectiveEndSec, sondern gleich lookaheadSec weiter in die (Replay-)Zukunft — und entsprechend
// mehr Kerzen, damit die zusätzliche Zukunft nicht die gleiche Menge an ALTER Historie vom
// Fensteranfang verdrängt. Zahlt sich beim wiederholten "+1 Kerze"-Klicken aus (Wunsch Philip
// 2026-07-20: "fetch doch gleich die nächsten 4 Stunden, dann gibt's nur einen Roundtrip") — jeder
// Klick innerhalb des Lookahead-Fensters landet danach direkt im Cache-Hit oben, OHNE dass sich am
// eigentlichen Verhalten etwas ändert: die Anzeige bleibt strikt durch clipReplay() auf den
// ECHTEN replayUntil begrenzt, unabhängig davon, wie weit im Voraus schon gecacht ist. Der
// Hit-Check oben vergleicht bewusst weiterhin gegen den WAHREN (unverschobenen) effectiveEndSec,
// nicht gegen einen pro Aufruf neu verschobenen Wert — sonst würde die "Sicherheitsmarge" nie
// tatsächlich aufgebraucht und jeder Schritt bliebe trotzdem ein Cache-Miss.
export async function fetchCandlesCached(fetchFn, symbol, bar, targetCount, toMs, lookaheadSec = 0) {
  const { candles: cached, completeUpTo,coverage } = await getCachedCandles(symbol, bar);
  const effectiveEndSec = toMs != null ? Math.floor(toMs / 1000) : Math.floor(Date.now() / 1000);

  if (toMs != null && cached.length > 0) {
    const hit = cachedCandlesUpTo(cached, completeUpTo, effectiveEndSec, targetCount, lookaheadSec,coverage);
    if (hit) return hit;
  }

  if (toMs == null && cached.length > 0 && !hasLargeCandleGap(cached.slice(-targetCount))) {
    const lastCachedTime = cached[cached.length - 1].time;
    const barSeconds = barSecondsFor(bar);
    const elapsedBars = Math.max(1, Math.ceil((effectiveEndSec - lastCachedTime) / barSeconds));
    // +5 Puffer (Wochenend-/Feiertagslücken, Uhrzeit-Ungenauigkeiten). Nach oben durch targetCount
    // gedeckelt: bei einer sehr alten Cache-Lücke (z.B. App seit Wochen nicht offen) ist ein
    // Delta-Fetch ohnehin nicht günstiger als der volle Fetch — dieser Fetch deckt dann aber
    // möglicherweise NICHT bis lastCachedTime zurück, lässt also ggf. eine neue Lücke stehen
    // (siehe mergeCandles) -> completeUpTo bewusst NICHT setzen, sonst würde ein späterer
    // Replay-Request in genau diese neue Lücke fälschlich als "gecacht" durchgehen.
    const catchUpCount = Math.min(elapsedBars + 5, targetCount);
    const fresh = await fetchFn(symbol, bar, catchUpCount, undefined);
    // Bug-Report Philip 2026-08-18: der gedeckelte Delta-Fetch reichte nicht bis lastCachedTime
    // zurück (Ursache damals: forex_candles-Archiv seit Tagen eingefroren, siehe forexCandles.js'
    // MAX_ARCHIVE_GAP_SEC) — mergeCandles hat die Lücke zwischen dem alten `cached`-Stand und
    // `fresh` klaglos stehen gelassen, komplett unproblematisch für den (hier bewusst nicht
    // gesetzten) completeUpTo-Mechanismus wie im Kommentar oben beschrieben, ABER der zurückgegebene
    // Array landet 1:1 als allCandles im Chart — die Lücke war sichtbar (EURUSD M5, ~16h). Reicht
    // `fresh` nicht bis lastCachedTime zurück (mehr als MAX_ACCEPTABLE_GAP_SEC dazwischen, also kein
    // plausibles Wochenende/Feiertag), den nicht mehr erreichbaren alten `cached`-Teil verwerfen
    // statt mit Loch weiterzumergen — fresh deckt targetCount für sich allein bereits ab.
    const bridgesGap = fresh.length > 0 && fresh[0].time - lastCachedTime <= MAX_ACCEPTABLE_GAP_SEC;
    const merged = bridgesGap ? mergeCandles(cached, fresh) : fresh;
    // Verworfener alter Teil: dessen Coverage gilt nicht mehr (der Bereichs-Cache des Struktur-Panes läse sonst eine gekürzte Historie).
    await setCachedCandles(symbol, bar, merged, bridgesGap ? completeUpTo : null, bridgesGap ? coverage : []);
    return merged.slice(-targetCount);
  }

  // Nichts gecacht, oder Cache reicht (im Replay-Fall) nicht bis toMs zurück/nicht tief genug ->
  // ganz normal voll fetchen, wie ohne Cache — im Replay-Fall gleich mit Lookahead (siehe oben).
  // `fetchFn` liefert dabei IMMER die tatsächlichen, autoritativen Kerzen bis genau
  // fetchEffectiveEndSec (siehe cachedCandlesUpTo oben) -> completeUpTo entsprechend hochsetzen,
  // im Live-Fall (toMs null) unangetastet lassen (siehe Delta-Zweig oben, dieselbe Begründung:
  // "jetzt" ist kein stabiler Vergleichspunkt für später).
  //
  // Bug-Report Philip 2026-08-10: GBPUSD M1 im Replay-Modus zeigte einen komplett leeren Chart,
  // ohne Fehler. REPLAY_LOOKAHEAD_SEC ist eine FESTE Sekundenzahl (aus 2500 M5-Kerzen abgeleitet,
  // siehe timeframes.js) — für ein feingranulares Timeframe wie M1 (60s/Kerze statt 300s) ergibt
  // dieselbe Sekundenzahl 12.500 statt 2.500 Lookahead-Kerzen. Der addierte count (targetCount +
  // 12.500) sprengt jeden Live-Request; die Forex-Fetch-Funktionen (forexCandles.js) bekommen vom
  // Server dann still weniger Kerzen zurück, aus einem Fenster NAH AM (weit in der Zukunft
  // liegenden) fetchToMs statt um den eigentlichen Replay-Zeitpunkt — clipReplay() im Chart
  // filtert diese "falschen" Kerzen danach komplett weg, macht den Chart leer, kein Fehler, weil
  // der Fetch selbst ja erfolgreich war. MAX_LOOKAHEAD_BARS deckelt das auf den Wert, für den
  // REPLAY_LOOKAHEAD_SEC ursprünglich kalibriert wurde (M5s eigener Wert bleibt dadurch
  // unverändert, nur feinere Timeframes wie M1/M3 werden jetzt gebremst) — UND lookaheadSec wird
  // aus genau diesem gedeckelten Wert zurückgerechnet (nicht die volle REPLAY_LOOKAHEAD_SEC
  // verwendet), sonst bliebe fetchToMs trotz gedeckeltem count viel zu weit in der Zukunft und
  // dieselbe Fensterverschiebung träte einfach abgeschwächt wieder auf.
  const lookaheadBars = toMs != null && lookaheadSec > 0 ? Math.min(Math.ceil(lookaheadSec / barSecondsFor(bar)), MAX_LOOKAHEAD_BARS) : 0;
  const cappedLookaheadSec = lookaheadBars * barSecondsFor(bar);
  const fetchToMs = lookaheadBars > 0 ? toMs + cappedLookaheadSec * 1000 : toMs;
  const fetchEffectiveEndSec = fetchToMs != null ? Math.floor(fetchToMs / 1000) : effectiveEndSec;
  const fresh = await fetchFn(symbol, bar, targetCount + lookaheadBars, fetchToMs);
  const merged = cached.length > 0 ? mergeCandles(cached, fresh) : fresh;
  const freshThrough=toMs!=null?safeCompleteUpTo(fresh,fetchEffectiveEndSec):null;
  const verified=toMs!=null&&!hasLargeCandleGap(fresh)
    ?addCandleCoverage(coverage,fresh[0]?.time,freshThrough,barSecondsFor(bar)):coverage;
  await setCachedCandles(symbol, bar, merged,verified.at(-1)?.to ?? completeUpTo,verified);
  return fresh;
}

// Alle Kerzen in [fromSec, toSec] statt einer Anzahl (Struktur-2.0-Kette ab festem Start, strukturKetteLaden.js). Holt nur die Stücke, die
// coverage nicht deckt; fetchRange(symbol, bar, von, bis) muss den Bereich vollständig liefern (Archiv + Live-Rest). Die Coverage beginnt am
// angefragten Start: beginnt das Archiv später (XAU), ist davor nachweislich nichts. Sie endet an der letzten geschlossenen Kerze (nowSec).
export async function fetchCandleRangeCached(fetchRange, symbol, bar, fromSec, toSec, nowSec = Math.floor(Date.now() / 1000)) {
  const { candles: cached, completeUpTo, coverage } = await getCachedCandles(symbol, bar);
  const sec = barSecondsFor(bar);
  const luecken = [];
  let a = fromSec;
  for (const r of coverage) {
    if (r.to < a) continue;
    if (r.from > toSec) break;
    if (r.from > a) luecken.push([a, r.from - 1]);
    a = Math.max(a, r.to + 1);
  }
  if (a <= toSec) luecken.push([a, toSec]);
  const imBereich = (rows) => rows.filter((c) => c.time >= fromSec && c.time <= toSec);
  if (!luecken.length) return imBereich(cached);
  const frisch = await Promise.all(luecken.map(([von, bis]) => fetchRange(symbol, bar, von, bis)));
  let merged = cached, cov = coverage;
  luecken.forEach(([von, bis], i) => {
    merged = mergeCandles(merged, frisch[i]);
    // Gedeckt nur, was der Abruf belegt: keine grobe Innenlücke, und hinkt die letzte Kerze grob hinterher (Archiv steht), nur bis zu ihr.
    // Sonst stünde eine Lücke dauerhaft als gedeckt in IndexedDB (Gotcha CLAUDE.md, „poisoned cache“).
    const ende = Math.min(bis, nowSec - sec), belegt = frisch[i].length && !hasLargeCandleGap(frisch[i]) ? safeCompleteUpTo(frisch[i], ende) : null;
    if (belegt != null) cov = addCandleCoverage(cov, von, Math.min(ende, belegt), sec);
  });
  await setCachedCandles(symbol, bar, merged, cov.at(-1)?.to ?? completeUpTo, cov);
  return imBereich(merged);
}

// Sicherheitsnetz — NICHT gegen den konkreten Bug vom 2026-07-21 selbst (der ist an der Wurzel
// gefixt, siehe replayFetchToMs in chartTimeUtils.js: ein korrekt gebauter Request fällt gar nicht
// erst kurz aus), sondern gegen die Poisoning-MECHANIK, die ihn zweimal reload-fest gemacht hat:
// completeUpTo wurde bisher IMMER auf den vollen angefragten Zeitpunkt gesetzt, komplett unabhängig
// davon, was tatsächlich zurückkam. Ein normaler 1-Bar-Shortfall (z.B. die gerade noch offene
// aktuelle Kerze) ist dabei NICHT von einem Bug zu unterscheiden — beide sehen für diese Funktion
// identisch aus, MAX_ACCEPTABLE_GAP_SEC (4 Tage, deckt lange Wochenenden/Feiertage ab, siehe
// cachedCandlesUpTo-Kommentar oben zu echten Marktschließzeiten) fängt deshalb bewusst nur GROBE
// Ausreißer ab (leere/fast leere Antwort trotz erfolgreichem Request), nicht jeden kleinen
// Rand-Shortfall. Ein leerer fresh-Response claimt gar keine Vollständigkeit mehr — der nächste
// Aufruf fetcht dann automatisch neu, statt für immer auf einem falschen Stand hängen zu bleiben.
const MAX_ACCEPTABLE_GAP_SEC = 4 * 24 * 3600;
// Ein aktueller letzter Balken beweist keine vollständige Historie. Bei groben Innenlücken
// erneut aus dem Archiv laden; normale Forex-Wochenenden bleiben Cache-Treffer.
export function hasLargeCandleGap(candles) {
  return candles.some((c, i) => i > 0 && c.time - candles[i - 1].time > MAX_ACCEPTABLE_GAP_SEC);
}

export function safeCompleteUpTo(fresh, fetchEffectiveEndSec) {
  const lastFreshTime = fresh.length > 0 ? fresh[fresh.length - 1].time : null;
  if (lastFreshTime == null) return null;
  return fetchEffectiveEndSec - lastFreshTime <= MAX_ACCEPTABLE_GAP_SEC ? fetchEffectiveEndSec : lastFreshTime;
}
