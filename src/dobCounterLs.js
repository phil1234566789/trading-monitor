// Gegen-LS zum OB1 eines DOB (vorerst nur Feature, keine Sperre): jüngster LS in Gegenrichtung (TS1.1 mit LS-Reaktion passed), der bei
// OB1-Erkennung bekannt ist und dessen Extrem bis dahin hält. Bezug OB1, nicht Entry (Philip: „die Entries sind auch noch nicht perfekt“).
// Die Messung mit Bezug Entry bzw. über Gegen-LS mit eigenem DOB fand keinen stabilen Effekt; die zweite hatte Lookahead (Gegen-DOB erst
// nach dem Entry erkannt), siehe side-session-notes gegen-ls-analyse. Hier nur die saubere Definition als Rohwert für spätere Prüfungen.
// Nur Merkmalsgrenze, sperrt nichts: ältere Gegen-LS zählen als „kein Gegen-LS“ (wie die Messung, 48 h decken Wochenende + Vortag).
export const DOB_COUNTER_LS_MAX_AGE_SECONDS=48*3600;

// select: createLiquiditySweepSelector (candidates, lsReactionVerdict, h1AtrBefore). ob1: {startTime, recognizedAt, top, bottom}.
// Abstand = Gegen-Extrem bis zur nahen OB1-Kante (Short: Unterkante, Long: Oberkante) in H1-ATR(14) bei OB1-Erkennung.
export function dobCounterLs({select,direction,ob1}){
 const dir=direction==='short'?1:-1,known=ob1.recognizedAt;
 if(!Number.isFinite(known))return null;
 for(const c of select.candidates({dir:-dir,before:known})){
  if(c.touchTime<known-DOB_COUNTER_LS_MAX_AGE_SECONDS)break;
  const broken=c.reaction.extremeBrokenAt;
  if(broken!=null&&broken<known)continue;
  const v=select.lsReactionVerdict(c);
  if(v.status!=='passed'||!(v.sourceKnownAt<=known))continue;
  const extremePrice=c.reaction.extreme.price,atr=select.h1AtrBefore(known),edge=dir===1?ob1.bottom:ob1.top;
  return {ageH:Math.round((ob1.startTime-c.touchTime)/36)/100,distH1Atr:atr?Math.round(Math.abs(extremePrice-edge)/atr*100)/100:null,
   extremePrice,touchTime:c.touchTime,lsPrice:(v.witness??c.primary).price};
 }
 return null;
}
