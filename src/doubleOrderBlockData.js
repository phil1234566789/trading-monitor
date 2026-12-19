import {fetchInitialCandles} from './forexCandles.js';
import {fetchCandlesCached,fetchCandleRangeCached} from './candleCache.js';
import {kettenStartSec} from './strukturKette.js';
import {lade} from './strukturKetteLaden.js';
import {TRADE_SETUP_M5_CANDLE_COUNT} from './priceChartConstants.js';
import {closedChecklistCandles} from './chartTechnik/index.ts';
import {doubleOrderBlockInput} from './doubleOrderBlockInput.js';

// Vorlauf für Journal-Entry c) und die DOB-Checkliste (useDobTradePair): 2500 M5 vor dem Stand. Der Chart liest seine DOBs dagegen aus
// kettenVerlauf.dobStand (strukturKetteLaden.js, Live-Fenster der Lib); a/b-Routen, die erst nach dem Marktschluss entschieden werden, können
// hier und dort verschieden stehen. H4/D1-Chartvorlauf darf nicht Jahre an M1-Daten anfordern.
// olderM5: M5 ab dem Kettenstart wie im Chart, nur für unberührte OB1 früherer Sessions.
export async function loadDoubleOrderBlockCandles(symbol,evaluatedAt) {
  const m5=closedChecklistCandles(await fetchCandlesCached(fetchInitialCandles,symbol,'5m',TRADE_SETUP_M5_CANDLE_COUNT,evaluatedAt*1000),'5m',evaluatedAt);
  if(!m5.length)return {m5,m1:[],olderM5:[]};
  const [m1,olderM5]=await Promise.all([fetchCandlesCached(fetchInitialCandles,symbol,'1m',TRADE_SETUP_M5_CANDLE_COUNT*5+5,evaluatedAt*1000),
    fetchCandleRangeCached(lade,symbol,'5m',kettenStartSec('5m'),evaluatedAt)]);
  return {m5,m1:closedChecklistCandles(m1,'1m',evaluatedAt),olderM5};
}

// Die Erkennung läuft abseits des UI-Threads, auch bei langem M1-Vorlauf. Callbacks statt Promise:
// der Aufrufer setzt seinen Status im selben Tick wie die Worker-Antwort.
// options (optional): DOB-Optionen des Aufrufers, z. B. engulfingRoute für Route d. sessionAt (optional): Zeitpunkt in der Session, deren ältere OB1 zählen.
export function runDoubleOrderBlockWorker({m5,m1,symbol,evaluatedAt,options,sessionAt,olderM5},{onResult,onError}) {
  const worker=new Worker(new URL('./doubleOrderBlockChartWorker.js',import.meta.url),{type:'module'});
  worker.onmessage=({data})=>{worker.terminate();data.error?onError(data.error):onResult(data.result);};
  worker.onerror=()=>{worker.terminate();onError(null);};
  worker.postMessage(doubleOrderBlockInput({m5,m1,symbol,evaluatedAt,options,sessionAt,olderM5}));
  return worker;
}
