// DOB-Indikator: die Paare kommen aus der Struktur-2.0-Kette (kettenDobs = usePriceChartStructure2.dobs, kettenVerlauf.dobStand im Worker);
// der Indikator rechnet nichts selbst, er zeichnet nur und hält kein Paar aus der Zukunft.
import {beforeEach,expect,it,vi} from 'vitest';
import {useDoubleOrderBlockChart} from '../src/composables/useDoubleOrderBlockChart.js';
import {renderDoubleOrderBlocks} from '../src/doubleOrderBlockRendering.js';
vi.mock('../src/doubleOrderBlockRendering.js',()=>({renderDoubleOrderBlocks:vi.fn(()=>[]),hitDoubleOrderBlock:vi.fn(),doubleOrderBlockDetails:vi.fn(()=> '')}));
const coverage={source:'native-fxcm-bid',m5:{from:100,through:1200,count:3},m1:{from:100,through:1200,count:15}};
const context=()=>({enabled:true,symbol:'XAUUSD',evaluatedAt:1200,candles:[{time:100}],series:{detachPrimitive:vi.fn()},
  kettenDobs:{asOf:1200,pairs:[{id:'pair'}],coverage}});
beforeEach(()=>vi.clearAllMocks());

it('zeichnet die Paare der Ketten-Sicht mit Ausschnitt im Status und löst sie beim Ausschalten', () => {
  const c=context(),a=useDoubleOrderBlockChart(()=>c),primitive={};
  renderDoubleOrderBlocks.mockReturnValueOnce([{primitive}]);
  a.refresh();
  expect(renderDoubleOrderBlocks.mock.calls[0][1]).toEqual([{id:'pair'}]);
  expect(a.status.value).toContain('1 bestätigt im Ausschnitt');expect(a.status.value).toContain('M5 ab');expect(a.status.value).toContain('M1 ab');
  c.enabled=false;a.refresh();expect(c.series.detachPrimitive).toHaveBeenCalledWith(primitive);expect(a.status.value).toBe('');a.dispose();
});

it('kein Blick in die Zukunft: eine Sicht von einem späteren Stand (Replay-Rücksprung) zeichnet nichts, bis die neue da ist', () => {
  const c=context(),a=useDoubleOrderBlockChart(()=>c),primitive={};
  renderDoubleOrderBlocks.mockReturnValueOnce([{primitive}]);
  a.refresh();
  c.evaluatedAt=600;a.refresh();
  expect(c.series.detachPrimitive).toHaveBeenCalledWith(primitive);
  expect(renderDoubleOrderBlocks.mock.calls.at(-1)[1]).toEqual([]);
  c.kettenDobs={asOf:600,pairs:[{id:'früher'}],coverage};a.refresh();
  expect(renderDoubleOrderBlocks.mock.calls.at(-1)[1]).toEqual([{id:'früher'}]);a.dispose();
});

it('live: die Paare der letzten Sicht bleiben stehen, während die nächste Minute rechnet', () => {
  const c=context(),a=useDoubleOrderBlockChart(()=>c);a.refresh();
  c.evaluatedAt=1260;a.refresh();
  expect(renderDoubleOrderBlocks.mock.calls.at(-1)[1]).toEqual([{id:'pair'}]);a.dispose();
});

it('ohne Ketten-Sicht: nichts gezeichnet, Status sagt, dass geladen wird', () => {
  const c=context();c.kettenDobs=null;const a=useDoubleOrderBlockChart(()=>c);a.refresh();
  expect(renderDoubleOrderBlocks.mock.calls.at(-1)[1]).toEqual([]);expect(a.status.value).toContain('laden');a.dispose();
});

it('der eingefrorene Pin und sein Stand schlagen ein gleichnamiges Live-Paar mit Loss', () => {
  const frozen={id:'same',entries:{a:{outcome:{status:'open'}}}},live={id:'same',entries:{a:{outcome:{status:'loss'}}}};
  const c=context();c.pinnedSnapshots=[{pair:frozen,evaluatedAt:900}];c.hoveredPin=c.pinnedSnapshots[0];c.kettenDobs.pairs=[live];
  const original=JSON.stringify(c.hoveredPin),a=useDoubleOrderBlockChart(()=>c);a.refresh();
  const call=renderDoubleOrderBlocks.mock.calls.at(-1);expect(call[1]).toEqual([frozen]);expect(call[4].pairEvaluatedAt.get('same')).toBe(900);expect(JSON.stringify(c.hoveredPin)).toBe(original);a.dispose();
});

it('Fehler der DOB-Anfrage steht im Status, nichts gezeichnet', () => {
  const c=context();c.kettenDobs={fehler:'offline'};const a=useDoubleOrderBlockChart(()=>c);a.refresh();
  expect(a.status.value).toContain('offline');expect(renderDoubleOrderBlocks.mock.calls.at(-1)[1]).toEqual([]);a.dispose();
});
