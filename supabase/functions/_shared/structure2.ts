// Struktur 2.0 für Edge Functions (dob-watcher, trading-monitor-mcp): derselbe Kern wie im Chart
// (src/structure2/), hier nur typisiert weitergereicht, damit Chart und Messung identisch rechnen.
import type { Candle } from "./orderBlocks.ts";
import * as core from "../../../src/structure2/structure2.js";

export type Phase = "up" | "down" | "korrektur" | "konsolidierung" | "unbestaetigt";
export type Zeitebene = "D1" | "4H" | "1H" | "M15" | "M5";
export type StructureBars = Partial<Record<"1D" | "4h" | "1h" | "15m" | "5m", Candle[]>> & { instrument?: string };
export interface D1Pivot { direction: "high" | "low"; price: number; time: number }

export interface MessFelder {
  kette: string;
  klasse: "trend" | "countertrend" | null;
  d1: "mit" | "gegen" | "ohne";
  bosDa: boolean;
  bosZeit: number | null;
  drehung: boolean;
  zielTyp: "htf_ob" | "extrem" | null;
  zielPreis: number | null;
  [phaseTf: `phase${string}`]: Phase | null;
}

export interface ChainOptions {
  chain?: Zeitebene[];
  perioden?: Partial<Record<Zeitebene, number>>;
  pivots1D?: D1Pivot[];
  instrument?: string;
}

// deno-lint-ignore no-explicit-any
export type StructureChain = any;

export const analyzeChain = (bars: StructureBars, opts?: ChainOptions): StructureChain => core.analyzeChain(bars, opts as never);
export const messFelder = (chain: StructureChain, opts: { asOf: number; tradeRichtung: "long" | "short" }): MessFelder =>
  core.messFelder(chain, opts) as MessFelder;
export const structureContext = core.structureContext;
