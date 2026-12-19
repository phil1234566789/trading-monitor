import {watch} from 'vue';
import {INSTRUMENTS} from '../instrumentConfig.js';
import {ALL_ACCOUNTS_ID} from '../tradingAccounts.js';

// ?journalTrade=<Position> oder ?journalRange=<Dealing Range> (dann deren jüngste Ausführung).
const target=value=>{const id=Number(value.journalTrade),rangeId=Number(value.journalRange),ok=n=>Number.isSafeInteger(n)&&n>0;
 return ok(id)?{key:`t${id}`,match:t=>t.id===id}:ok(rangeId)?{key:`r${rangeId}`,match:t=>t.dealingRangeId===rangeId}:null;};
export function useJournalRoute(query,{trades,currentSymbol,selectedTradingAccountId,showTrades,replayActive,replayTime,open,select}){
 let opened=null;
 watch(query,value=>{
  if(!target(value))return;
  if(INSTRUMENTS.includes(value.instrument))currentSymbol.value=value.instrument;
  selectedTradingAccountId.value=ALL_ACCOUNTS_ID;
  showTrades.value=true;
 },{immediate:true});
 watch([trades,query],()=>{
  const wanted=target(query());
  if(!wanted||opened===wanted.key)return;
  const trade=trades.value.find(t=>wanted.match(t)&&t.instrument===currentSymbol.value);
  if(!trade)return;
  // Ein alter Replay-Stichtag würde den verlinkten, späteren Fill im Chart ausblenden.
  replayTime.value=trade.exitTime??trade.entryTime;replayActive.value=true;
  opened=wanted.key;open(trade);void select(trade);
 });
}
