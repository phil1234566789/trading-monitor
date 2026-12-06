import { LIQUIDITY_FRACTAL_PERIOD } from "../_shared/liquidityDetection.ts";
import { barSecondsFor } from "./timeframes.ts";
import { orderBlockLifecycle } from "../../../src/chartTechnik/index.ts";

// Replay-Rueckrechnung der persistierten Zonen/Level auf den Stand "as of asOfSec", aus db.ts
// herausgeloest (Datei ueber dem 1000-Zeilen-Backstop, und die Tests sollen ohne Supabase-Client
// importierbar sein).

const M5_SECONDS = barSecondsFor("5m");

// Ab wann ein Level/eine Zone ueberhaupt EXISTIERT — pivot_time/start_time sind nur die OEFFNUNG
// der jeweiligen Kerze, die Erkennung braucht danach noch Kerzen. Bis 12.09.2026 filterten beide
// Funktionen unten roh auf <= asOfSec und zeigten damit Niveaus, deren Preis zum Stichzeitpunkt
// noch gar nicht gelaufen war (GBPUSD 09.09.2026: ein 4H-Level 22h zu frueh, es lenkte Lanas
// Fall-4-Einordnung auf ein Zukunfts-Level).
//   Fraktal: bestaetigt, sobald LIQUIDITY_FRACTAL_PERIOD Kerzen NACH dem Pivot geschlossen sind
//   (isUpFractal prueft candles[p+1..p+5] in _shared/liquidity.ts) -> period + 1 Bars.
//   OB-Zone: detectOrderBlocks legt sie auf der MITTLEREN der drei FVG-Kerzen an, entdeckt wird sie
//   auf der darauffolgenden -> bekannt mit deren Schluss.
// Nebeneffekt, bewusst akzeptiert: liquidity_levels enthaelt auch find-or-create-Zeilen der
// Trade-Tools (findOrCreateLiquidityLevelId in db.ts) ohne Periode-5-Logik — die erscheinen dadurch
// pauschal 6 Bars zu spaet. Wenige Zeilen, und zu spaet ist die harmlose Fehlerrichtung.
const FRACTAL_CONFIRM_BARS = LIQUIDITY_FRACTAL_PERIOD + 1;
const OB_FORMATION_BARS = 2;

function existsAsOf(openSec: number, timeframe: string, bars: number, asOfSec: number): boolean {
  return openSec + bars * barSecondsFor(timeframe) <= asOfSec;
}

export interface ProbeCandle {
  time: number;
  high: number;
  low: number;
}

// Touch/Invalidation tragen die OEFFNUNGS-Zeit der Kerze, auf der sie erkannt wurden (endTime =
// cur.time in _shared/orderBlocks.ts, touchedTime = c.time in _shared/liquidity.ts) — bei einem
// 4H-Level also bis zu 4h vor dem echten Ereignis. Der Zeitstempel allein taugt damit weder als
// "schon passiert" (leakt Zukunft) noch als "noch nicht passiert" (verschweigt einen laufenden
// Sweep stundenlang, toedlich fuer M5-Intraday). Aufloesung: M5-Kerzen entscheiden.
//   - Ereigniszeit NACH asOfSec          -> eindeutig Zukunft, verschweigen
//   - Ereigniskerze bereits geschlossen  -> eindeutig Vergangenheit, unveraendert uebernehmen
//   - dazwischen (Kerze laeuft noch)     -> erste M5-Kerze suchen, die das Niveau wirklich bricht
// Ohne M5-Abdeckung bleibt es beim alten Verhalten (Ereigniszeit gilt) — lieber die bisherige
// Ungenauigkeit als ein neuer blinder Fleck.
function probeDecides(eventSec: number, timeframe: string, asOfSec: number, probe: ProbeCandle[]): boolean {
  return eventSec + barSecondsFor(timeframe) > asOfSec && probe.some((c) => c.time + M5_SECONDS >= eventSec && c.time <= asOfSec);
}

function resolveEventSec(
  eventSec: number,
  timeframe: string,
  asOfSec: number,
  probe: ProbeCandle[],
  breached: (c: ProbeCandle) => boolean,
): number | null {
  if (eventSec > asOfSec) return null;
  if (!probeDecides(eventSec, timeframe, asOfSec, probe)) return eventSec;
  // time + M5 <= asOfSec: nur abgeschlossene M5-Kerzen zaehlen, sonst leakt die laufende Kerze
  // dieselbe Zukunft eine Ebene tiefer.
  const hit = probe.find((c) => c.time >= eventSec && c.time + M5_SECONDS <= asOfSec && breached(c));
  return hit ? hit.time : null;
}

const toSec = (iso: string) => new Date(iso).getTime() / 1000;

// Frueheste Ereigniszeit, die noch in einer laufenden Kerze liegt — Signal fuer den Aufrufer, ob er
// ueberhaupt M5-Kerzen nachladen muss (siehe asOfProbeCandles in db.ts). null = kein Zweifelsfall.
export function earliestAmbiguousEventSec(
  rows: { timeframe: string; touched: boolean; invalidated?: boolean; end_time: string | null }[],
  asOfSec: number | undefined,
): number | null {
  if (asOfSec == null) return null;
  let earliest: number | null = null;
  for (const r of rows) {
    if (!r.touched && !r.invalidated) continue;
    if (r.end_time == null) continue;
    const eventSec = toSec(r.end_time);
    if (eventSec > asOfSec || eventSec + barSecondsFor(r.timeframe) <= asOfSec) continue;
    if (earliest == null || eventSec < earliest) earliest = eventSec;
  }
  return earliest;
}

// Analog zu applyAsOf unten fuer liquidity_levels, aber fuer ob_zones: end_time ist hier der
// Zeitpunkt, an dem die Zone entweder touched ODER invalidated wurde (siehe detectOrderBlocks in
// _shared/orderBlocks.ts — waechst mit jeder Kerze, friert bei einem der beiden Ereignisse ein).
// Laeuft die Ereigniskerze noch, entscheidet die Lib auf den M5-Kerzen, welcher Zustand schon galt:
// die brechende Kerze ist kein Touch.
// Eine Zone, deren start_time NACH asOfSec liegt, existierte zu diesem Zeitpunkt noch nicht.
// Bug-Report Lana 2026-08-02: get_data_export zeigte Zonen mit start_time NACH dem Replay-Cutoff.
export function applyAsOfZones<
  T extends {
    timeframe: string;
    direction: string;
    top: number;
    bottom: number;
    start_time: string;
    touched: boolean;
    invalidated: boolean;
    end_time: string | null;
    retested?: boolean;
    retested_at?: string | null;
  },
>(rows: T[], asOfSec: number | undefined, probe: ProbeCandle[] = []): T[] {
  if (asOfSec == null) return rows;
  return rows
    .filter((r) => existsAsOf(toSec(r.start_time), r.timeframe, OB_FORMATION_BARS, asOfSec))
    .map((r) => {
      let row = r;
      // end_time == null bei touched/invalidated kommt von poi-watcher nie vor (es schreibt beide
      // immer zusammen) — unveraendert durchreichen statt zu raten.
      if ((row.touched || row.invalidated) && row.end_time != null) {
        const eventSec = toSec(row.end_time);
        const reset = { ...row, touched: false, invalidated: false, end_time: null };
        if (eventSec > asOfSec) row = reset;
        else if (probeDecides(eventSec, row.timeframe, asOfSec, probe)) {
          const zone = { dir: row.direction === "long" ? 1 : -1, top: row.top, bottom: row.bottom };
          const { touchedAt, brokenAt } = orderBlockLifecycle(zone, probe, { from: eventSec, asOf: asOfSec, sec: M5_SECONDS, zoneSec: barSecondsFor(row.timeframe) });
          const at = touchedAt ?? brokenAt;
          row = at == null ? reset : { ...row, touched: touchedAt != null, invalidated: brokenAt != null, end_time: new Date(at * 1000).toISOString() };
        }
      }
      // retested_at ist unabhaengig von end_time (Retest kann lange NACH dem Touch bestaetigt
      // werden, siehe orderblöcke.md#retest-status) — eigener Rueckrechnungs-Schritt, sonst dieselbe
      // Bug-Klasse. Bewusst ohne M5-Aufloesung: ein Retest wird ueber einen KERZENSCHLUSS ausserhalb
      // der Zone definiert, ist also ohnehin erst zum Kerzenschluss entschieden, und fuer eine
      // bestaetigte Confluence spielt das Alter laut Doku keine Rolle.
      if (row.retested) {
        const knownAt = row.retested_at == null ? null : toSec(row.retested_at) + barSecondsFor(row.timeframe);
        if (knownAt == null || knownAt > asOfSec) row = { ...row, retested: false, retested_at: null };
      }
      return row;
    });
}

// Rekonstruiert den Stand "as of asOfSec" statt des Live-Stands: ein Pivot, der erst NACH asOfSec
// entstanden ist, existierte damals noch nicht (raus); ein Sweep, der aus Sicht des Stichzeitpunkts
// noch nicht passiert war, wird zurueckgenommen. Bug-Report Philip 2026-08-02: beim Backtesten
// zeigte get_data_export den AKTUELLEN Live-Sweep-Stand statt des Stands zum Replay-Zeitpunkt —
// dadurch fielen damals noch unberuehrte Level durch den RECENT_SWEEP_COUNT-Filter.
export function applyAsOf<T extends { timeframe: string; direction: string; price: number; pivot_time: string; touched: boolean; end_time: string | null }>(
  rows: T[],
  asOfSec: number | undefined,
  probe: ProbeCandle[] = [],
): T[] {
  if (asOfSec == null) return rows;
  return rows
    .filter((r) => existsAsOf(toSec(r.pivot_time), r.timeframe, FRACTAL_CONFIRM_BARS, asOfSec))
    .map((r) => {
      if (!r.touched || r.end_time == null) return r;
      const eventSec = toSec(r.end_time);
      const resolved = resolveEventSec(eventSec, r.timeframe, asOfSec, probe, (c) => (r.direction === "high" ? c.high >= r.price : c.low <= r.price));
      if (resolved == null) return { ...r, touched: false, end_time: null };
      if (resolved !== eventSec) return { ...r, end_time: new Date(resolved * 1000).toISOString() };
      return r;
    });
}
