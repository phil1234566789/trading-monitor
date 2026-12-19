import {candleDirection,candlePatternsIn} from './chartTechnik/index.ts';

// Konfig-Merkmale je DOB-Trade (Philip): eine jsonb-Spalte features in dob_trade_setups statt einer Spalte je Merkmal. Schreiben
// (Fill, Setup im Watcher) und Lesen (dobGuardrails, Statistikseite) laufen nur über diese Datei, die Schlüsselnamen stehen hier.
// Deno-tauglich (Watcher-Bundle): nur relative Importe mit Dateiendung.
export const DOB_FEATURE_KEYS=Object.freeze({counterCandles3:'counter_candles_3',counterCandles5:'counter_candles_5'});
// Gegen-Price-Action (src/chartTechnik/candlePatterns.js): je Mustertyp die Zahl der Muster gegen den Trade in den letzten k=1..5 geschlossenen M5.
export const DOB_COUNTER_PA_KEY='counter_pa',DOB_COUNTER_PA_WINDOW=5;
const M5=300;

// Gegenkerzen (DOB-PA, Labor lab-reeval): Kerzen mit Farbe gegen die Trade-Richtung unter den letzten n M5, die vor dem Entry
// geschlossen sind. Session-ignorierte Kerzen zählen mit (echte Preise). m5Candles aufsteigend.
function lastClosedM5(m5Candles,entryTime,n){
 let hi=m5Candles.length,lo=0;
 while(lo<hi){const m=(lo+hi)>>1;if(m5Candles[m].time+M5<=entryTime)lo=m+1;else hi=m;}
 return m5Candles.slice(Math.max(0,lo-n),lo);
}
const againstSide=direction=>direction==='short'?'bull':'bear';
export function dobCounterCandles(m5Candles,entryTime,direction,n){
 return lastClosedM5(m5Candles,entryTime,n).filter(c=>candleDirection(c)===againstSide(direction)).length;
}
// Star zählt nur, wenn alle drei Kerzen im Fenster liegen (candlePatternsIn), deshalb je k neu suchen statt kumulieren.
export function dobCounterPa(m5Candles,entryTime,direction){
 const last=lastClosedM5(m5Candles,entryTime,DOB_COUNTER_PA_WINDOW),out={hammer:[],star:[]};
 for(let k=1;k<=DOB_COUNTER_PA_WINDOW;k++){
  const found=candlePatternsIn(last.slice(-k)).filter(p=>p.side===againstSide(direction));
  for(const type of Object.keys(out))out[type].push(found.filter(p=>p.type===type).length);
 }
 return out;
}

export function dobTradeFeatures({m5Candles,entryTime,direction}){
 return {[DOB_FEATURE_KEYS.counterCandles3]:dobCounterCandles(m5Candles,entryTime,direction,3),
  [DOB_FEATURE_KEYS.counterCandles5]:dobCounterCandles(m5Candles,entryTime,direction,5),
  [DOB_COUNTER_PA_KEY]:dobCounterPa(m5Candles,entryTime,direction)};
}

// Teilprofit mit SL auf Entry ab atR (Konfig partialAtR/partialBe): Rest-Verlauf aus dobMaxR(..., {breakevenAtR}) je gespeicherter
// Stufe, Schlüssel be_<atR>_*. Gelesen über dobBreakevenRest, gerechnet in src/dobPartialProfit.js.
export const DOB_BREAKEVEN_AT_R_LEVELS=[3];
const beKey=(atR,field)=>`be_${String(atR).replace('.','_')}_${field}`;
export const dobBreakevenFeatures=(atR,{maxR,slHit,ambiguousR})=>({[beKey(atR,'max_r')]:maxR,[beKey(atR,'stopped')]:slHit,[beKey(atR,'ambiguous_r')]:ambiguousR});
export function dobBreakevenRest(features,atR){
 const maxR=features?.[beKey(atR,'max_r')];
 return Number.isFinite(maxR)?{maxR,stopped:features[beKey(atR,'stopped')]===true,ambiguousR:features[beKey(atR,'ambiguous_r')]??null}:null;
}
// Positionsende je SL-Variante (src/dobOnePosition.js): {dob, be_<atR>, swing} mit je {times, stop} aus dobStepTimes.
export const DOB_POSITION_END_KEY='pos_end';
export const dobPositionEndVariant=atR=>atR==null?'dob':`be_${String(atR).replace('.','_')}`;

// POI-Art LQ-Sweep (src/dobLqSweepPoi.js): welches LS-Reaktion-Setup trägt und wie es am DOB hängt. Die Stufe (edge/overlap/adjacent)
// entscheidet die Konfig (poiMatchMode); HTF-OB-Trades schreiben keine dieser Schlüssel.
// Keine Detektorversion: trade_setups.detector_version hält nach Backfills das alte Etikett (Trigger preserve_trade_setup_provenance).
export const DOB_POI_FEATURE_KEYS=Object.freeze({match:'poi_match',gapUsd:'poi_gap_usd',tradeSetupId:'poi_trade_setup_id',matchedOb:'poi_matched_ob',
 matchedEdge:'poi_matched_edge',lsPrice:'poi_ls_price',lsPivotTime:'poi_ls_pivot_time',lsTouchedTime:'poi_ls_touched_time',
 // Kausale LS-Auswahl (Lauf v2): Herkunft ('causal'/'none'), Zahl und Liste der gültigen LS der Sweep-Kerze, Start des Umkehr-OB.
 lsSource:'poi_ls_source',lsCount:'poi_ls_count',lsLevels:'poi_ls_levels',reactionObStart:'poi_reaction_ob_start',
 // Kopplung v3 (dobLqSweepCoupling.js): Werte zu R1–R5 je Trade.
 coupling:'poi_coupling',lsReaction:'poi_ls_reaction'});
export const dobPoiFeatures=poi=>poi?.kind!=='ts11'?{}:Object.fromEntries(Object.entries(DOB_POI_FEATURE_KEYS).map(([field,key])=>[key,poi[field]??null]));
export const dobPoiFeature=(features,field)=>features?.[DOB_POI_FEATURE_KEYS[field]]??null;

// Lesen: Zeile aus dob_trade_setups bzw. Setup des Watchers; ältere Läufe ohne features liefern {} (kein Urteil, keine Sperre).
export const dobFeaturesOf=rowOrSetup=>rowOrSetup?.features??{};
export const dobFeature=(features,key)=>Number.isFinite(features?.[DOB_FEATURE_KEYS[key]])?features[DOB_FEATURE_KEYS[key]]:null;

// v3d (nur Merkmal, keine Sperre): Gegenimpuls (src/dobCounterImpulse.js) und Gegen-LS mit Bezug OB1 (src/dobCounterLs.js); null = keiner.
export const DOB_COUNTER_FEATURE_KEYS=Object.freeze({counterImpulse:'counter_impulse',counterLs:'counter_ls'});
export const dobCounterFeatures=values=>Object.fromEntries(Object.entries(DOB_COUNTER_FEATURE_KEYS).map(([field,key])=>[key,values[field]??null]));
// Gegen-FVG (M1) der OB2-Reaktion am Entry (src/dobOpposingM1Fvg.js), gerechnet in checkDobTradeSetup; null = keine.
export const DOB_OPPOSING_M1_FVG_KEY='opposing_m1_fvg';
// Entry-OB des Trades (Trade-Setup 3.0): Der Einstieg kann an einem neuen M5-OB nach OB2 liegen, second_ob_start bleibt OB2 und sagt dann nicht, wo eingestiegen wurde.
// Geschrieben wird er immer, auch wenn er OB2 ist. Läufe vor LQ-Sweep v15 haben das Feld nicht.
export const DOB_ENTRY_OB_KEY='entry_ob';
export const dobEntryObFeature=({startTime,top,bottom})=>({[DOB_ENTRY_OB_KEY]:{start_time:startTime,top,bottom}});
// Für die Anzeige: nur ein Entry-OB, der nicht OB2 ist, sonst null (OB2 zeigt der Chart schon).
export function dobNewEntryOb(row){
 const ob=row.features?.[DOB_ENTRY_OB_KEY];
 return ob&&ob.start_time!==row.second_ob_start?{startTime:ob.start_time,top:ob.top,bottom:ob.bottom}:null;
}
