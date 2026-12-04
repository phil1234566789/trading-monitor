// Ein Entry = ein Trade (Philip): gleiche Richtung, Entry-Zeit und Entry-Preis zählen einmal, auch wenn mehrere DOB-Paare (anderer OB2,
// anderer SL) ihn tragen. Es bleibt das Paar mit dem hinteren OB2: Long der tiefere SL, Short der höhere (der Retest hat diesen OB erreicht).
// Gemeinsam für Lauf (scripts/dobSetupGrid.mjs uniqueDobTrades) und Alarm (dobAlarmEvents). Felder camelCase wie die Setups.
export const dobEntryKey=t=>`${t.direction}:${t.entryTime}:${t.entryPrice}`;
export const dobBackOb2=(a,b)=>(b.direction==='long'?b.stopPrice<a.stopPrice:b.stopPrice>a.stopPrice)?b:a;
