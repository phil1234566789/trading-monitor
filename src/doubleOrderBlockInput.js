import {closedChecklistCandles,detectDoubleOrderBlocks,dobLiveWindowStart,untouchedOlderOrderBlocks} from './chartTechnik/index.ts';
import {markIgnored,markHtfObCandles} from './ignoredCandles.js';

// Einzige Stelle, die die DOB-Eingabe baut: Chart-Seite (Worker) und Chart-Debugger sehen so dieselben
// geschlossenen und session-ignorierten Kerzen; ignorierte Kerzen ändern FVG-Füllung und SL.
// h1/h4 (optional) für die POI in checkDobTradeSetup(): wie die HTF-OBs im Chart mit Session-Extremen.
// options (optional): DOB-Optionen des Aufrufers, unverändert durchgereicht.
export function doubleOrderBlockInput({m5,m1,h1,h4,symbol,evaluatedAt,options,sessionAt,olderM5}) {
 const input={m5Candles:markIgnored(closedChecklistCandles(m5,'5m',evaluatedAt),symbol),
  m1Candles:markIgnored(closedChecklistCandles(m1,'1m',evaluatedAt),symbol),instrument:symbol,evaluatedAt};
 if(h1||h4)input.htfCandles={'1h':markHtfObCandles(closedChecklistCandles(h1??[],'1h',evaluatedAt),symbol),
  '4h':markHtfObCandles(closedChecklistCandles(h4??[],'4h',evaluatedAt),symbol)};
 if(olderM5?.length)input.olderM5Candles=markIgnored(closedChecklistCandles(olderM5,'5m',evaluatedAt),symbol);
 if(options)input.options=options;
 if(sessionAt!=null)input.sessionAt=sessionAt;
 return input;
}

// Ältere OB1 gehören zur Session von sessionAt. „Entry finden“ rechnet bis Ende des Berliner Tags, also hinter den Marktschluss; ohne sessionAt
// kämen dort die OBs der nächsten Session. olderM5Candles (optional): M5 ab dem Kettenstart, weil ein unberührter OB Monate alt sein kann.
export const olderOrderBlocksFor=input=>untouchedOlderOrderBlocks({...input,m5Candles:input.olderM5Candles??input.m5Candles})
 .zu(dobLiveWindowStart(input.m1Candles,input.instrument,input.sessionAt??input.evaluatedAt),input.m1Candles);
export const doubleOrderBlocksWithOlder=input=>detectDoubleOrderBlocks({...input,olderOrderBlocks:olderOrderBlocksFor(input)});
