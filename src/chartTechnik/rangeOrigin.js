// Ursprung der aktuellen Range (Low bei Short, High bei Long): LQ-Algo (liquiditySourceOwnership.js) und Struktur 2.0
// (h4Analyse lsGueltig) prüfen damit dieselbe LS-Regel.
// Ein LS-Pivot muss älter sein als das Extrem der aktuellen Range, an dem die Bewegung zum Sweep beginnt (Low bei Short, High bei Long),
// auch im Trend: Philip zu P493 „nach meiner Regel ist das kein richtiger LS“ (LS 08:50 nach Low 08:35); P489 fällt damit bewusst weg.
export const rangeOriginTime=(current,expectedTrend)=>(expectedTrend==='downtrend'?current?.low:current?.high)?.pivotTime;
export const pivotBeforeRangeOrigin=(current,expectedTrend,pivotTime)=>{
 const origin=rangeOriginTime(current,expectedTrend);
 return Number.isFinite(origin)&&pivotTime<origin;
};
