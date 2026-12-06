// Reine Session-Vorkommen-Berechnung + Kontext-Zuordnung, extrahiert aus sessions.js/dataExport.js
// (Chat 2026-08-02) — bewusst OHNE jeden Browser-Import (kein localStorage/Vue-reactive/Supabase-
// Client), damit dieses Modul auch außerhalb des Browsers (Deno, MCP-Server) direkt importierbar
// ist. Gleicher Schnitt wie liquidity.js → liquidityDetection.js und orderBlocks.js →
// orderBlockDetection.js (siehe CLAUDE.md "MCP-Server") — sessions.js selbst importiert
// sessionOccurrences/ALL_DAYS jetzt von hier und re-exportiert sie, öffentliche API unverändert.
// buildSessionContextLookup/contextForPivot lebten vorher als Kopien nur in dataExport.js
// (Frontend) — hier zentral, nimmt sessionConfigs (bereits nach Instrument/highLowRelevant
// gefiltert) UND die Zeitzonen-Offset-Funktion als Parameter entgegen statt den globalen
// `sessions`-Singleton bzw. eine fest verdrahtete Berlin-Funktion vorauszusetzen — sonst wäre eine
// der beiden Browser-Abhängigkeiten (sessions.js' localStorage-Singleton) wieder mit drin.

import { PIP_SIZE } from "../pipConfig.js";

const DAY_SEC = 24 * 3600;

// Bug-Report Philip 2026-08-29: bonusLabelForPivot/contextForPivot vergaben "Asia-High" allein
// darüber, ob ein Pivot ZEITLICH in die Asia-Session fiel und dir===1 war ("high"-Pivot-Typ,
// higher/lower high) — nicht darüber, ob sein PREIS tatsächlich dem höchsten Punkt der Session
// entspricht. Ein M5-Sweep-Level mitten in der Session (z.B. 1.35946) wurde so fälschlich als
// "Asia-High" gelabelt, obwohl das echte Asia-High bei 1.35985 lag. Fix: sessionExtremeSuffix
// vergleicht den Pivot-Preis gegen rangeHigh/rangeLow der Occurrence (aus echten Kerzen berechnet,
// siehe attachRangeExtremes) — Epsilon wie SAME_PRICE_EPSILON in dataExport.ts (0.05 Pips), da
// Pivot- und Kerzen-Preis aus derselben Kerzenserie stammen und bei echter Übereinstimmung exakt
// gleich sein sollten.
const SESSION_EXTREME_EPSILON = 0.05 * PIP_SIZE;

// Nachbesserung Philip 2026-08-29 (4 angepinnte GBPUSD-M5-Level, Asia-Session 28.08.2026, echtes
// High 1.35985 / Low 1.35875 / Mid 1.35930, Range 11 Pips): der erste Wurf gab ALLES, was nicht
// exakt High/Low traf, pauschal als "Mid" aus — dadurch wurden zwei Level fälschlich als "Asia-Mid"
// gelabelt, die weder nah am High noch nah am rechnerischen Mid lagen (1.35981, 5,1 Pips vom Mid
// entfernt/46% der Range; 1.35966, 3,6 Pips/33%), während die beiden echten Fälle (1.35985 exakt
// High; 1.35946, 1,6 Pips vom Mid/15%) korrekt sein sollten. "Mid" ist (anders als High/Low) kein
// echter Tick, sondern ein rein rechnerischer Wert — ein Sweep trifft ihn so gut wie nie exakt,
// braucht also eine Toleranzzone statt eines Epsilon-Vergleichs wie bei High/Low. 20% der Range
// um den Mittelpunkt liegt zwischen dem größten bestätigten Treffer (15%) und dem kleinsten
// bestätigten Nicht-Treffer (33%) — bei weiteren Fehlklassifizierungen hier nachjustieren, echte
// Kalibrierungsdaten schlagen jede a-priori-Zahl.
// Philip 2026-08-29, direkt im Anschluss: "Mid" nur für Asia — bei NY/MMM/anderen Sessions reicht
// ihm ein korrektes High/Low, kein Mid-Konzept gewünscht. Deshalb per Label statt global geprüft
// (MID_RELEVANT_SESSION_LABEL), nicht über ein neues Sessions-Modal-Flag — "Asia" ist der einzige
// Session-Name, den Philip dafür bisher nennt.
const MID_RELEVANT_SESSION_LABEL = "asia";
const SESSION_MID_TOLERANCE_RATIO = 0.2;

// Berechnet den tatsächlichen High/Low-Preis der Session-Occurrence aus den übergebenen Kerzen
// (oldest-first, {time,high,low}) — null, wenn keine Kerze in den Zeitraum fällt (z.B. weil der
// Aufrufer gar keine/zu wenig Kerzen mitgibt, siehe candles-Parameter unten). Nur EINMAL pro
// Occurrence berechnet (in buildSessionContextLookup), nicht pro Pivot.
function attachRangeExtremes(occurrence, candles) {
  let rangeHigh = null;
  let rangeLow = null;
  for (const c of candles) {
    if (c.time < occurrence.startSec || c.time >= occurrence.endSec) continue;
    if (rangeHigh == null || c.high > rangeHigh) rangeHigh = c.high;
    if (rangeLow == null || c.low < rangeLow) rangeLow = c.low;
  }
  return { ...occurrence, rangeHigh, rangeLow };
}

// "High"/"Low"/"Mid"/null. Fallback auf die alte rein zeitfenster-basierte Zuordnung (dir-abhängig,
// kein Preisvergleich), wenn für diese Occurrence kein rangeHigh/rangeLow bekannt ist (kein/leerer
// candles-Parameter, oder die Occurrence liegt außerhalb des mitgegebenen Kerzenfensters, z.B. ein
// Monate alter, weiterhin unberührter 1H-Pivot außerhalb des 7-Tage-M5-Lookbacks) — für diesen Fall
// ist eine echte Preis-Verifikation nicht möglich, alte Zuordnung ist die beste verfügbare Näherung.
// null (kein Treffer) bedeutet: kein besonderes Merkmal, weder High/Low noch Mid — nicht "irgendwas
// dazwischen ist automatisch Mid" (das war der Bug-Report 2026-08-29, siehe SESSION_MID_TOLERANCE_RATIO).
// label: der Session-Name (z.B. "Asia"/"NY"/"MMM") — Mid gilt nur für MID_RELEVANT_SESSION_LABEL,
// alle anderen Sessions bekommen ausschließlich High/Low (oder null), siehe Kommentar oben.
function sessionExtremeSuffix(price, dir, occurrence, label) {
  if (occurrence.rangeHigh == null || occurrence.rangeLow == null) return dir === 1 ? "High" : "Low";
  if (dir === 1 && Math.abs(price - occurrence.rangeHigh) <= SESSION_EXTREME_EPSILON) return "High";
  if (dir === -1 && Math.abs(price - occurrence.rangeLow) <= SESSION_EXTREME_EPSILON) return "Low";
  if (label.toLowerCase() === MID_RELEVANT_SESSION_LABEL) {
    const range = occurrence.rangeHigh - occurrence.rangeLow;
    const mid = (occurrence.rangeHigh + occurrence.rangeLow) / 2;
    if (range > 0 && Math.abs(price - mid) <= SESSION_MID_TOLERANCE_RATIO * range) return "Mid";
  }
  return null;
}

// Wochentage für das "days"-Feld einer Session (Chat 2026-07-26: "Session Indikatoren am WE
// weglassen"). 0=So..6=Sa wie JS Date#getDay()/#getUTCDay().
export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

// session.days ist null/undefined für alte, vor diesem Feature angelegte Sessions — das bedeutet
// "jeden Tag", NICHT "nie", sonst würden bestehende Sessions beim ersten Laden nach dem Feature
// plötzlich unsichtbar.
export function daysOrAll(days) {
  return days && days.length > 0 ? days : ALL_DAYS;
}

// Findet den UTC-Zeitpunkt der LOKALEN Mitternacht des Tages, der "nearUtcSec" lokal enthält.
// 2026-08-24: die vorige 2-Schritt-Fixpunkt-Iteration (Offset an nearUtcSec selbst abgefragt) hing
// sich am Tag der Herbst-Umstellung (lokal 25h, z.B. 26.10.2025) endlos auf — der zweite
// Iterationsschritt oszillierte exakt zwischen den beiden Offset-Regimen der doppelt vorkommenden
// Stunde und lieferte "utcGuess" unverändert zurück, wodurch sessionOccurrences' äußere Schleife
// (dayStart bleibt stehen) nie terminierte (gefunden beim Jahres-Backtest über
// rsiDivergenceStats.ts, das als erster Aufrufer je eine so lange Zeitspanne am Stück durchlief).
// Fix: den Offset an einem Punkt knapp NACH der groben Mitternacht abfragen (30min genügt, jede
// DST-Umstellung passiert lokal frühestens um 01:00) statt an der Tagesgrenze selbst — das liegt
// nie in der doppelten Stunde. Damit das auch bei einem 25h-Tag den nächsten Kalendertag trifft statt
// wieder denselben, ruft sessionOccurrences() diese Funktion mit einer +3h-Sicherheitsmarge auf
// (siehe dort), nicht mehr mit einem reinen "+DAY_SEC".
function localMidnightUtc(nearUtcSec, offsetMinutesFn) {
  const roughOffsetSec = offsetMinutesFn(nearUtcSec) * 60;
  const roughLocalSec = nearUtcSec + roughOffsetSec;
  const dayStartRoughLocalSec = Math.floor(roughLocalSec / DAY_SEC) * DAY_SEC;
  const probeLocalSec = dayStartRoughLocalSec + 30 * 60;
  const probeApproxUtcSec = probeLocalSec - roughOffsetSec;
  const offsetSec = offsetMinutesFn(probeApproxUtcSec) * 60;
  return dayStartRoughLocalSec - offsetSec;
}

// Lokaler Wochentag (0=So..6=Sa) eines UTC-Zeitpunkts, der bereits lokale Mitternacht ist.
function localWeekday(dayStartUtcSec, offsetMinutesFn) {
  const offsetSec = offsetMinutesFn(dayStartUtcSec) * 60;
  return new Date((dayStartUtcSec + offsetSec) * 1000).getUTCDay();
}

// Liefert alle Vorkommen (Start/Ende in echten UTC-Sekunden) einer täglich wiederkehrenden Session
// im Fenster [rangeStartSec, rangeEndSec]. fromMinutes/toMinutes sind Minuten seit Mitternacht in
// LOKALER Zeit — toMinutes <= fromMinutes bedeutet eine Session, die über Mitternacht läuft.
// tzOffsetMinutes ist entweder eine Zahl (fester Offset, für deterministische Tests) ODER eine
// Funktion (utcSec) => Offset-Minuten (für echte DST-Korrektheit).
// days (optional): welche lokalen Wochentage (0=So..6=Sa) diese Session überhaupt STARTEN darf,
// siehe ALL_DAYS/daysOrAll. null/undefined = jeden Tag (Altverhalten).
//
// JSDoc-Typ für tzOffsetMinutes hier nicht nur Doku — ohne den Union-Typ leitet TS' allowJs-
// Inferenz für einen Cross-Directory-Import aus dem MCP-Server (siehe scripts/rsiDivergenceStats.ts) nur
// `number` aus dem Default-Wert `= 0` her und lehnt eine Funktions-Übergabe ab, obwohl die Laufzeit
// (typeof tzOffsetMinutes === "function") beides längst unterstützt — gleiches Muster wie
// computeRsi in rsi.js (siehe dortiger Kommentar).
/**
 * @param {number} fromMinutes
 * @param {number} toMinutes
 * @param {number} rangeStartSec
 * @param {number} rangeEndSec
 * @param {number | ((utcSec: number) => number)} [tzOffsetMinutes]
 * @param {number[] | null} [days]
 * @returns {{startSec: number, endSec: number}[]}
 */
export function sessionOccurrences(fromMinutes, toMinutes, rangeStartSec, rangeEndSec, tzOffsetMinutes = 0, days = null) {
  if (rangeStartSec == null || rangeEndSec == null || rangeEndSec <= rangeStartSec) return [];
  const offsetMinutesFn = typeof tzOffsetMinutes === "function" ? tzOffsetMinutes : () => tzOffsetMinutes;
  const allowedDays = daysOrAll(days);

  // Ein Tag Puffer VOR dem Fenster: eine über Mitternacht laufende Session, die am Vortag beginnt,
  // kann noch bis in rangeStartSec hineinreichen.
  let dayStart = localMidnightUtc(rangeStartSec - DAY_SEC, offsetMinutesFn);

  const results = [];
  // Puffer-Tag NACH dem Fenster ebenso großzügig — der Überlappungs-Filter unten verwirft ohnehin
  // jedes Vorkommen, das tatsächlich außerhalb liegt, eine Iteration zu viel ist also harmlos.
  while (dayStart <= rangeEndSec + DAY_SEC) {
    if (allowedDays.includes(localWeekday(dayStart, offsetMinutesFn))) {
      const startSec = dayStart + fromMinutes * 60;
      let endSec = dayStart + toMinutes * 60;
      if (toMinutes <= fromMinutes) endSec += DAY_SEC;
      if (endSec > rangeStartSec && startSec < rangeEndSec) {
        results.push({ startSec, endSec });
      }
    }
    // +3h Marge statt reinem "+DAY_SEC": ein Herbst-Umstellungstag hat lokal 25h, +DAY_SEC allein
    // würde noch INNERHALB desselben Tages landen und localMidnightUtc liefert (korrekt) dessen
    // eigene Mitternacht erneut zurück -> Endlosschleife, siehe Kommentar dort.
    dayStart = localMidnightUtc(dayStart + DAY_SEC + 3 * 3600, offsetMinutesFn);
  }
  return results;
}

// sessions-Zeile für die Kerzen-Markierung (Ignore-Fenster UND Session-Extreme). Ohne high_low_relevant markiert
// htfObCandles keine Session-Kante, die HTF-OBs von dob-watcher und DOB-Läufen wichen so still von ob_zones ab.
export const SESSION_ROW_COLUMNS = 'label,danger,from_minutes,to_minutes,days,ignore_liquidity,high_low_relevant';
export function sessionFromRow(r) {
  return { label: r.label, danger: r.danger, fromMinutes: r.from_minutes, toMinutes: r.to_minutes, days: r.days,
    ignoreLiquidity: r.ignore_liquidity ?? false, highLowRelevant: r.high_low_relevant ?? false };
}

// Markiert die Kerzen, die in einer "Liquidität ignorieren"-Session liegen, mit `ignored: true` —
// für die Spread Hour, deren breite Rollover-Dochte auf anderen Feeds gar nicht existieren und
// deshalb weder ein Level erzeugen noch eines beenden sollen ("als ob die candles nicht da wären").
// Ein FLAG statt eines gefilterten Arrays, weil die beiden Verbraucher es unterschiedlich brauchen:
// die Fraktal-Erkennung darf die Kerze einfach weglassen (ein Fraktal ist ein reines
// High/Low-Muster, eine Lücke stört es nicht), die FVG-Erkennung dagegen NICHT — dort würden sonst
// die Nachbarn der Lücke zusammenrücken und die Stundenbewegung dazwischen als FVG erfunden.
// `danger` ist hier bewusst kein Kriterium: Asia ist genauso "forbidden", ihre Level will Philip
// aber behalten. sessionConfigs: schon auf ein Instrument gefiltert (Aufrufer-Pflicht, wie überall).
export function markIgnoredCandles(candles, sessionConfigs, tzOffsetMinutesFn) {
  if (!candles || candles.length === 0) return candles ?? [];
  const relevant = sessionConfigs.filter((s) => s.ignoreLiquidity);
  if (relevant.length === 0) return candles;
  const fenster = relevant.flatMap((s) =>
    sessionOccurrences(s.fromMinutes, s.toMinutes, candles[0].time, candles[candles.length - 1].time + 1, tzOffsetMinutesFn, s.days),
  );
  // Nur Kerzen, die ganz im Fenster liegen: Eine 4H-Kerze ab 23:00 läuft bis 03:00 und ist keine Spread-Hour-Kerze
  // (sonst fiel XAU 4H 29.01. 23:00 als C1 aus und mit ihr der OB 30.01. 03:00).
  const bar = candleBarSeconds(candles);
  return candles.map((c) => (fenster.some((o) => c.time >= o.startSec && c.time + bar <= o.endSec) ? { ...c, ignored: true } : c));
}

// Kerzenlänge in Sekunden aus dem kleinsten Abstand der ersten Kerzen (Wochenend-Lücken sind größer); 0 bei weniger als zwei Kerzen.
export function candleBarSeconds(candles) {
  let bar = Infinity;
  for (let i = 1; i < Math.min(candles.length, 50); i++) bar = Math.min(bar, candles[i].time - candles[i - 1].time);
  return Number.isFinite(bar) ? bar : 0;
}

function firstIndexAtOrAfter(candles, sec) {
  let lo = 0, hi = candles.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (candles[mid].time < sec) lo = mid + 1; else hi = mid; }
  return lo;
}

// Markiert je Occurrence einer highLowRelevant-Session die Kerze mit dem Session-Tief/-Hoch
// (sessionLowKnownAt/sessionHighKnownAt = Session-Ende). Die HTF-OB-Erkennung nutzt das erst ab
// diesem Zeitpunkt, deshalb darf die Markierung auch über später geladene Kerzen laufen. Occurrences,
// die vor der ersten Kerze beginnen, bleiben unmarkiert: ihr Extrem ist nicht vollständig bekannt.
export function markSessionExtremes(candles, sessionConfigs, tzOffsetMinutesFn) {
  if (!candles || candles.length === 0) return candles ?? [];
  const relevant = sessionConfigs.filter((s) => s.highLowRelevant);
  if (relevant.length === 0) return candles;
  const out = candles.slice();
  const first = candles[0].time;
  for (const s of relevant) {
    for (const o of sessionOccurrences(s.fromMinutes, s.toMinutes, first, candles[candles.length - 1].time + 1, tzOffsetMinutesFn, s.days)) {
      if (o.startSec < first) continue;
      let lo = -1, hi = -1;
      for (let i = firstIndexAtOrAfter(out, o.startSec); i < out.length && out[i].time < o.endSec; i++) {
        if (out[i].ignored) continue;
        if (lo < 0 || out[i].low < out[lo].low) lo = i;
        if (hi < 0 || out[i].high > out[hi].high) hi = i;
      }
      if (lo >= 0) out[lo] = { ...out[lo], sessionLowKnownAt: Math.min(out[lo].sessionLowKnownAt ?? Infinity, o.endSec) };
      if (hi >= 0) out[hi] = { ...out[hi], sessionHighKnownAt: Math.min(out[hi].sessionHighKnownAt ?? Infinity, o.endSec) };
    }
  }
  return out;
}

// Eingabe der HTF-OB-Erkennung (1H/4H), Kerzen bereits per markIgnoredCandles markiert: eine
// ignorierte Kerze ohne Spanne (O=H=L=C, Gold-Tagespause) ist kein Handel und fällt weg, damit die
// Bewegung über die Pause eine FVG bilden kann (Philip, XAU H1 03.11.2026). M1/M5 bleiben unberührt.
export function htfObCandles(candles, sessionConfigs, tzOffsetMinutesFn) {
  const traded = (candles ?? []).filter((c) => !(c.ignored && c.high === c.low));
  return markSessionExtremes(traded, sessionConfigs, tzOffsetMinutesFn);
}

// Sitzungs-Kontext fürs LQ-Level (Chat 2026-07-30, Philip: "wenn ne Session 'high/low
// entscheidend' true hat, dann & das LQ-Level gehört zur Session ... context: 'asia high'") — nur
// Sessions mit highLowRelevant, deren TATSÄCHLICHES Zeitfenster (DST-aware) den Pivot-Zeitpunkt
// enthält. Erste passende Session gewinnt — mehrere überlappende highLowRelevant-Sessions
// desselben Instruments wären ein Konfigurationsfall, den Philip im Sessions-Modal selbst
// vermeiden müsste, keine eigene Prioritäts-Logik hier nötig.
// sessionConfigs: schon auf ein Instrument gefiltert (Aufrufer-Pflicht, siehe PriceChart.vue's
// `sessions.filter((s) => s.instrument === props.symbol)`-Muster) — hier zusätzlich auf
// highLowRelevant gefiltert. tzOffsetMinutesFn: (utcSec) => Offset-Minuten, z.B. Berlin-Offset.
// candles (optional, oldest-first {time,high,low}): Basis für den echten Session-High/Low je
// Occurrence (siehe attachRangeExtremes/sessionExtremeSuffix oben) — ohne candles (Default []),
// z.B. wenn ein Aufrufer keine passende Kerzenserie zur Hand hat, greift der alte rein
// zeitfenster-basierte Fallback in sessionExtremeSuffix.
export function buildSessionContextLookup(sessionConfigs, rangeStartSec, rangeEndSec, tzOffsetMinutesFn, candles = []) {
  return sessionConfigs
    .filter((s) => s.highLowRelevant)
    .map((session) => ({
      label: session.label || "",
      occurrences: sessionOccurrences(session.fromMinutes, session.toMinutes, rangeStartSec, rangeEndSec, tzOffsetMinutesFn, session.days).map(
        (o) => attachRangeExtremes(o, candles),
      ),
    }));
}

// "asia high"/"asia low"/"asia mid" (Philips Beispiel) — Label klein geschrieben, Suffix nach
// tatsächlichem Preisvergleich (sessionExtremeSuffix, siehe Bug-Report-Kommentar oben), kein
// separates Text-Template pro Session nötig. Philip: "selbst wenn noch mehr zum context
// dazukommt, reicht es einfach mehr Text dazuzuschreiben" — bewusst ein einzelner freier String,
// keine strukturierte {session, kind}-Aufteilung. dir: 1 (high) | -1 (low), wie im lokalen
// Liquidity-Level-Objekt (siehe liquidityDetection.js: buildLevel). price: der Pivot-Preis selbst,
// für den Vergleich gegen den echten Session-Extremwert.
export function contextForPivot(pivotTime, dir, price, sessionContextLookup) {
  for (const { label, occurrences } of sessionContextLookup) {
    const occurrence = occurrences.find((o) => pivotTime >= o.startSec && pivotTime < o.endSec);
    if (occurrence) {
      const suffix = sessionExtremeSuffix(price, dir, occurrence, label);
      return suffix ? `${label.toLowerCase()} ${suffix.toLowerCase()}`.trim() : null;
    }
  }
  return null;
}

// Chat 2026-08-26, Philip: "<bonus>" fürs LQ-Level-Label (Chart-Rendering, siehe liquidity.js:
// formatLiquidityLevelLabel) UND fürs "kontext"-Feld im Datenexport (Lana) — "Asia-High"/"NY-Low"/
// "MMM-High" statt contextForPivot's kleingeschriebenem "asia high". Eigene Funktion statt
// contextForPivot's Ausgabe nachträglich umzuformatieren: contextForPivot schreibt das Label
// bewusst klein (siehe dortiger Kommentar, Philip 2026-07-30, gilt für seine bisherigen
// Verwendungen unverändert weiter) — hier bleibt session.label dagegen UNVERÄNDERT stehen, weil
// Philip Session-Namen im Sessions-Modal bereits in der gewünschten Schreibweise tippt ("NY"/"MMM"/
// "Asia"); ein nachträgliches .toLowerCase() würde "NY" zu "Ny" verstümmeln.
export function bonusLabelForPivot(pivotTime, dir, price, sessionContextLookup) {
  for (const { label, occurrences } of sessionContextLookup) {
    const occurrence = occurrences.find((o) => pivotTime >= o.startSec && pivotTime < o.endSec);
    if (occurrence) {
      const suffix = sessionExtremeSuffix(price, dir, occurrence, label);
      return suffix && label ? `${label}-${suffix}` : null;
    }
  }
  return null;
}
