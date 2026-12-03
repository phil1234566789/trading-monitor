import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import * as liq from '../src/liquidityDetection.js';
import * as ob from '../src/orderBlockDetection.js';
import * as obRecog from '../src/orderBlockRecognitionTime.js';
import * as patterns from '../src/candlePatterns.js';
import * as age from '../src/ageTier.ts';
import * as atr from '../src/atr.js';
import * as ema from '../src/ema.js';
import * as rsi from '../src/rsi.js';
import * as rsiOutcome from '../src/rsiDivergenceOutcome.js';
import * as sessions from '../src/sessionOccurrences.js';
import * as m1Fvg from '../src/m1FairValueGap.js';
import * as msa from '../src/marketStructureAnalysis.ts';
import * as closeWindow from '../src/candleCloseWindow.ts';
import * as obBackend from '../supabase/functions/_shared/orderBlocks.ts';
import * as obMcp from '../supabase/functions/trading-monitor-mcp/orderBlockDetection.js';
import * as msaMcp from '../supabase/functions/trading-monitor-mcp/marketStructureAnalysis.ts';
import * as rsiMcp from '../supabase/functions/trading-monitor-mcp/rsi.js';
import * as rsiOutcomeMcp from '../supabase/functions/trading-monitor-mcp/rsiDivergenceOutcome.js';
import * as emaMcp from '../supabase/functions/trading-monitor-mcp/ema.js';
import * as closeWindowMcp from '../supabase/functions/trading-monitor-mcp/candleCloseWindow.ts';
import * as sessionsBackend from '../supabase/functions/_shared/sessionOccurrences.js';
import * as ageBackend from '../supabase/functions/_shared/ageTier.ts';
import { berlinOffsetMinutes } from '../src/berlinTime.js';

// Charakterisierung der Chart-Technik-Lib (Brain-Task chart-technik-lib): der Sollstand entstand VOR dem Umzug
// nach src/chartTechnik/ und dem Löschen der Laufzeit-Kopien. Umzug und Kopien-Ersatz dürfen ihn nicht ändern;
// wird er rot, hat sich Verhalten geändert. Erst nach Philips Ja zur Abweichungsliste (Phase 3) neu schreiben.
// Hash statt Volltext, weil die Ausgaben auf drei echten Wochen-Fixtures mehrere MB groß sind.
const digest = (value) => {
  const json = JSON.stringify(value, (_k, v) => (v instanceof Map ? [...v] : v instanceof Set ? [...v] : v));
  return `${Array.isArray(value) ? value.length : typeof value}:${createHash('sha256').update(json ?? 'undefined').digest('hex').slice(0, 16)}`;
};
const rows = (list) => list.map(([time, open, high, low, close]) => ({ time, open, high, low, close }));
const load = (name) => JSON.parse(readFileSync(new URL(`fixtures/setup1-parity/${name}-2026-11-20.json`, import.meta.url), 'utf8'));
const tz = (s) => berlinOffsetMinutes(s * 1000);

function frontendSide(f) {
  const configs = f.sessions.map(sessions.sessionFromRow);
  const m5 = sessions.markIgnoredCandles(rows(f.m5), configs, tz);
  const h1 = sessions.htfObCandles(sessions.markIgnoredCandles(rows(f.h1), configs, tz), configs, tz);
  const d1 = rows(f.d1);
  const t = f.evaluatedAt ?? m5.at(-1).time + 300;
  const out = {};
  const lvM5 = liq.detectLiquidityLevels(m5, 5), lvH1 = liq.detectLiquidityLevels(h1, 5);
  out.liqM5 = digest(lvM5);
  out.liqH1p2 = digest(liq.detectLiquidityLevels(h1, 2));
  out.liqRelevant = digest(liq.filterRelevantLevels(lvH1.highs, 10, true, h1.at(-1).close, 0.005));
  out.liqHtfSelect = digest(liq.selectRelevantHtfLevels([...lvH1.highs, ...lvH1.lows], h1.at(-1).close, { untouchedAbove: 3, untouchedBelow: 3, recentSwept: 2 }));
  out.liqConfirmed = digest(m5.slice(0, -10).map((_, p) => liq.confirmedLiquidityLevels(m5, p, 5)));
  const obsM5 = ob.detectOrderBlocks(m5, '5m');
  out.obM5 = digest(obsM5);
  out.obH1 = digest(ob.detectOrderBlocks(h1, '1H'));
  out.obH4Pct = digest(ob.detectOrderBlocks(h1, '4H', false));
  out.obEdgeH1 = digest(ob.detectOrderBlocksWithEdge(h1, '1H'));
  out.obLiq = digest([1, -1].map((dir) => liq.detectOrderBlockLiquidityLevels(obsM5, m5, dir, t)));
  out.obTouch = digest(obsM5.map((z) => m5.filter((c) => ob.candleTouchesOrderBlock(c, z) || ob.candleInvalidatesOrderBlock(c, z)).length));
  const recog = obRecog.orderBlockRecognitionTimes(m5, '5m');
  out.obRecog = digest(recog);
  out.obFollows = digest(obsM5.map((z) => lvM5.highs.concat(lvM5.lows).filter((l) => l.touched && obRecog.orderBlockFollowsSweep(z, l, recog.get(z.startTime))).length));
  out.patterns = digest([patterns.candlePatternsIn(m5), patterns.candlePatternsIn(h1)]);
  out.age = digest([0, 3600, 86399, 86400, 431999, 432000, 1e7].map(age.classifyAge));
  out.atr = digest([atr.wilderAtrValues(h1), atr.aggregateCandles(m5, 3600), atr.candlesInWindow(m5, t - 86400, t)]);
  const atrAt = atr.closedHourAtrResolver(h1);
  out.atrResolver = digest(m5.filter((_, i) => i % 50 === 0).map((c) => atrAt(c.time)));
  out.ema = digest([ema.computeEma(m5, 20), ema.computeEma(h1, 50)]);
  out.rsi = digest([rsi.computeRsi(m5), rsi.computeRsi(h1, 7)]);
  out.rsiZone = digest([10, 30, 50, 70, 90].map(rsi.rsiZone));
  out.rsiDiv = digest([rsi.detectRsiDivergence(m5), rsi.detectRsiDivergence(h1)]);
  const hist = rsi.detectRsiDivergenceHistory(m5);
  out.rsiDivHist = digest(hist);
  out.rsiOutcome = digest([hist.map((d) => rsiOutcome.classifyDivergenceOutcome(m5, d)), rsiOutcome.summarizeDivergenceOutcomes(m5, hist, 3, 60)]);
  out.sessMarked = digest([m5.filter((c) => c.ignored).map((c) => c.time), h1.map((c) => [c.sessionLowKnownAt, c.sessionHighKnownAt])]);
  out.sessExtremes = digest(sessions.markSessionExtremes(rows(f.m5), configs, tz));
  out.sessOcc = digest(configs.map((s) => sessions.sessionOccurrences(s.fromMinutes, s.toMinutes, m5[0].time, t, tz, s.days)));
  const lookup = sessions.buildSessionContextLookup(configs, h1[0].time, t, tz, h1);
  out.sessContext = digest(lvH1.highs.concat(lvH1.lows).map((p) => [sessions.contextForPivot(p.pivotTime, p.dir, p.price, lookup), sessions.bonusLabelForPivot(p.pivotTime, p.dir, p.price, lookup)]));
  out.m1Fvg = digest(m5.map((_, i) => [m1Fvg.confirmedM1Fvg(m5.map((c) => ({ ...c, time: c.time / 5 })), 'long', i + 1), m1Fvg.confirmedM1Fvg(m5.map((c) => ({ ...c, time: c.time / 5 })), 'short', i + 1)]));
  out.m1FvgBounds = digest([m1Fvg.m1FvgBounds('short', 0.0003, m5[10]), m1Fvg.m1FvgBounds('long', 0.0003, m5[10])]);
  out.msa = digest(structure(msa, h1, d1));
  out.closesPast = digest(m5.filter((_, i) => i % 97 === 0).map((c, i) => closeWindow.closesPastLevel(m5, i * 97, i * 97 + 40, c.close, i % 2 === 0)));
  return out;
}

function structure(lib, h1, d1) {
  const cutoff = d1.at(-60).time;
  const outer = lib.computeRangesPivots(h1, 5, cutoff), inner = lib.computeRangesPivots(h1, 2, cutoff);
  const steps = [];
  const state = lib.buildMarketStructureState(outer, inner, 5, 2, h1, { onStep: (at, s) => steps.push([at, s.trend]) });
  return [outer, inner, steps, lib.summarizeMarketStructureState(state), lib.deriveTrendReaction(state),
    lib.innermostStructureStart(state, null), lib.collectNestedChain(state).length];
}

// Backend-Kopien laufen über dieselben Kerzen; nach Phase 2 stehen hier die Re-Exporte der Lib.
function backendSide(f) {
  const configs = f.sessions.map(sessionsBackend.sessionFromRow);
  const m5 = sessionsBackend.markIgnoredCandles(rows(f.m5), configs, tz);
  const h1 = sessionsBackend.htfObCandles(sessionsBackend.markIgnoredCandles(rows(f.h1), configs, tz), configs, tz);
  const t = f.evaluatedAt ?? m5.at(-1).time + 300;
  const hist = rsiMcp.detectRsiDivergenceHistory(m5);
  return {
    sessMarked: digest([m5.filter((c) => c.ignored).map((c) => c.time), h1.map((c) => [c.sessionLowKnownAt, c.sessionHighKnownAt])]),
    obBackendM5: digest(obBackend.detectOrderBlocks(m5, '5m')),
    obBackendH1: digest(obBackend.detectOrderBlocks(h1, '1H')),
    obBackendBox: digest(obBackend.detectOrderBlocks(h1, '1H').map((z) => obBackend.isBoxInvalidated(h1.filter((c) => c.time > z.startTime), z, z.dir))),
    obMcpM5: digest(obMcp.detectOrderBlocks(m5, '5m')),
    obMcpH1: digest(obMcp.detectOrderBlocks(h1, '1H')),
    msa: digest(structure(msaMcp, h1, rows(f.d1))),
    rsi: digest([rsiMcp.computeRsi(m5), rsiMcp.detectRsiDivergence(m5), hist]),
    rsiOutcome: digest(rsiOutcomeMcp.summarizeDivergenceOutcomes(m5, hist, 3, 60)),
    ema: digest(emaMcp.computeEma(m5, 20)),
    closesPast: digest(m5.filter((_, i) => i % 97 === 0).map((c, i) => closeWindowMcp.closesPastLevel(m5, i * 97, i * 97 + 40, c.close, i % 2 === 0))),
    sessContext: digest(sessionsBackend.buildSessionContextLookup(configs, h1[0].time, t, tz, h1)),
    age: digest([0, 3600, 86399, 86400, 431999, 432000, 1e7].map(ageBackend.classifyAge)),
  };
}

for (const name of ['gbpusd', 'eurusd', 'xauusd']) {
  it(`${name}: Ausgaben der Chart-Technik-Funktionen bleiben beim Lib-Umzug gleich`, () => {
    const f = load(name);
    expect({ frontend: frontendSide(f), backend: backendSide(f) }).toMatchSnapshot();
  });
}
