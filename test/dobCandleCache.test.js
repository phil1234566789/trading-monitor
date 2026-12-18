import { afterEach, beforeEach, expect, it } from 'vitest';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { dobCandleCache } from '../scripts/dobCandleCache.mjs';

const SEC = 300, WINDOW = 10;
let outDir, counts;
beforeEach(async () => { outDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dob-cache-')); counts = []; });
afterEach(() => fs.rm(outDir, { recursive: true, force: true }));

// Lückenlose Kerzen bis toMs; wie der Server lehnt der Abruf eine Anzahl unter 1 ab.
const fetchInitialCandles = async (symbol, bar, count, toMs) => {
  counts.push(count);
  if (count < 1) throw new Error('Invalid candle request');
  const last = Math.floor(toMs / 1000 / SEC) * SEC;
  return Array.from({ length: count }, (_, i) => ({ time: last - (count - 1 - i) * SEC }));
};
const load = async (firstBar, startBar) => {
  const times = Array.from({ length: 1000 - firstBar }, (_, i) => ({ time: (firstBar + i) * SEC }));
  await fs.writeFile(path.join(outDir, 'candles-GBPUSD-m5.json'), JSON.stringify({ coveredFrom: 900 * SEC, rows: times }));
  const rows = await dobCandleCache({ outDir, symbol: 'GBPUSD', refresh: false, defaultStartSec: 0, startSec: startBar * SEC, fetchInitialCandles }).candles('5m', SEC, WINDOW);
  return rows.map(c => c.time / SEC);
};
const range = (from, to) => Array.from({ length: to - from }, (_, i) => from + i);

it('loads just the lead-in window when the cached candles already reach back past the new start', async () => {
  expect(await load(500, 800)).toEqual(range(490, 1000));
  expect(counts).toEqual([WINDOW]);
});
it('loads the gap plus the window when the cached candles begin after the new start', async () => {
  expect(await load(850, 800)).toEqual(range(790, 1000));
  expect(counts).toEqual([50 + WINDOW]);
});
it('does not fetch when the start is already covered', async () => {
  expect(await load(850, 900)).toEqual(range(850, 1000));
  expect(counts).toEqual([]);
});
