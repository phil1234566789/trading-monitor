// POI-Art des DOB-Setups (POI = Ursprungszone der Dealing Range, erkannt über die Kraft): htf_ob = aktive H1/H4-OB-Zone
// (alle Läufe v0–v3), lq_sweep = Sweep eines Liquiditätslevels (Erkennung folgt). Konfig (dob_guardrails), Läufe, Alarme und
// Statistik laufen je POI-Art getrennt, damit eine LQ-Sweep-Änderung HTF-OB nie mitverändert. Die Erkennung je Art steht in
// dobTradeSetup.js (DOB_POI_DETECTORS); setup.poi ist die gefundene Zone, poiType nur die Art.
export const DOB_POI_TYPES={htf_ob:'HTF-OB',lq_sweep:'LQ-Sweep'};
export const DOB_DEFAULT_POI_TYPE='htf_ob';
export const dobPoiTypeLabel=poiType=>DOB_POI_TYPES[poiType]??poiType;
// Kopplung des dob-watchers je Instrument: 'v3' = kausale Kopplung wie Lauf v3d, 'v2' = Geometrie + kausaler LS (Rückfall, falls ein
// Instrument das Edge-CPU-Limit reißt). Umschalten = Code-Push; Statistik und WR im Alarm folgen über dobCanonicalRunId.
export const DOB_LQ_LIVE_COUPLING=Object.freeze({XAUUSD:'v2',GBPUSD:'v2',EURUSD:'v2'}); // v3-Build-Tick riss auf der Edge das CPU-Limit (546 im Dry-Worst-Case 29.11.); zurück auf v3 erst nach Perf-Fix + Edge-Messung.
// Referenzlauf je Instrument und POI-Art (Statistik der Sperren im ⛔-Alarm): HTF-OB v3, LQ-Sweep nach Live-Kopplung; XAU ohne Instrument im Namen.
// Kopplung für einen Watcher-Aufruf: live immer DOB_LQ_LIVE_COUPLING; nur ein Dry-Aufruf darf sie per Body (coupling 'v2'/'v3') übersteuern,
// damit sich v3 auf der Edge messen lässt, während live v2 läuft.
/** @param {string} instrument @param {{dry?: boolean, coupling?: string}} [opts] */
export const dobLqCouplingFor=(instrument,{dry=false,coupling=undefined}={})=>dry&&(coupling==='v2'||coupling==='v3')?coupling:DOB_LQ_LIVE_COUPLING[instrument];
export function dobCanonicalRunId(instrument,poiType){
 const suffix=instrument==='XAUUSD'?'':`-${instrument.toLowerCase()}`;
 // LQ-Sweep: der Lauf, dessen Kopplung der dob-watcher live rechnet (Statistik und WR im Entry-Alarm), v3d bzw. v2 im Rückfall.
 return poiType==='lq_sweep'?`dob-lq-sweep${suffix}-${DOB_LQ_LIVE_COUPLING[instrument]==='v2'?'v2':'v3d'}`:`dob-setup${suffix}-v3`;
}
export function dobPoiTypeOf(poiType){
 if(poiType==null)return DOB_DEFAULT_POI_TYPE;
 if(!Object.hasOwn(DOB_POI_TYPES,poiType))throw new Error(`Unbekannte POI-Art ${poiType}`);
 return poiType;
}
