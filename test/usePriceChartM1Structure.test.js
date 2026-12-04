import { afterEach, describe, expect, it, vi } from 'vitest';
import { effectScope, nextTick, reactive } from 'vue';
vi.mock('../src/forexCandles.js', () => ({ fetchInitialCandles: vi.fn() }));
vi.mock('../src/ignoredCandles.js', () => ({ markIgnored: rows => rows }));
vi.mock('../src/afterBrowserPaint.js', () => ({ afterBrowserPaint: fn => { fn(); return () => {}; } }));
vi.mock('../src/structureOverlay.js', () => ({ renderLowerStructure: vi.fn() }));
import { renderLowerStructure } from '../src/structureOverlay.js';
import { usePriceChartM1Structure, m1StructureRequest, M1_STRUCTURE_MAX_BARS } from '../src/composables/usePriceChartM1Structure.js';

const rows = Array.from({ length: 120 }, (_, i) => ({ time: i * 60, open: 10, close: 10, high: 11 + Math.sin(i), low: 9 + Math.sin(i) }));
let scope;
afterEach(() => { scope?.stop(); vi.clearAllMocks(); });
function setup(over = {}, fetchCached = vi.fn(async () => rows)) {
  scope = effectScope();
  const props = reactive({ symbol: 'GBPUSD', currentBar: '5m', replayUntil: 6000, showM1Structure: true,
    m1StructureFrom: 1200, m1StructureTo: 4800, showLiquidityDebug: false, ...over });
  const api = scope.run(() => usePriceChartM1Structure(props, { fetchCached, now: () => 7_000_000 }));
  api.create({}); api.refresh(rows.filter((_, i) => i % 5 === 0));
  return { props, api, fetchCached };
}
const flush = async () => { await nextTick(); await new Promise(r => setTimeout(r)); };

describe('M1 structure over a chosen range', () => {
  it('validates the range and caps expensive requests', () => {
    expect(m1StructureRequest(1200, 600, 9000).reason).toBe('range');
    expect(m1StructureRequest(9000, 9600, 6000).reason).toBe('future');
    expect(m1StructureRequest(0, M1_STRUCTURE_MAX_BARS * 60, Infinity).reason).toBe('too-long');
    expect(m1StructureRequest(1200, 4800, 3000)).toEqual({ from: 1200, until: 3000, count: 30 + 11 });
  });
  it('loads only up to the range end and anchors the structure at the range start', async () => {
    const s = setup();
    await flush();
    expect(s.fetchCached).toHaveBeenCalledTimes(1);
    expect(s.fetchCached.mock.calls[0].slice(1, 5)).toEqual(['GBPUSD', '1m', 60 + 11, 4800_000]);
    expect(s.api.status.value).toMatchObject({ state: 'ready', from: 1200 });
    const [, structure] = renderLowerStructure.mock.calls.at(-1);
    expect(structure.pivotsOuter.every(p => p.pivotTime >= 1200)).toBe(true);
  });
  it('does not load while hidden and reloads when the range changes', async () => {
    const s = setup({ showM1Structure: false });
    await flush();
    expect(s.fetchCached).not.toHaveBeenCalled();
    expect(s.api.status.value.state).toBe('waiting');
    s.props.showM1Structure = true; await flush();
    s.props.m1StructureFrom = 1800; await flush();
    expect(s.fetchCached).toHaveBeenCalledTimes(2);
    expect(s.api.status.value.from).toBe(1800);
  });
  it('reports an invalid range instead of loading', async () => {
    const s = setup({ m1StructureFrom: 4800, m1StructureTo: 1200 });
    await flush();
    expect(s.fetchCached).not.toHaveBeenCalled();
    expect(s.api.status.value.state).toBe('range');
  });
});
