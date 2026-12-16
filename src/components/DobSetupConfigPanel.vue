<script setup>
import {computed,ref,watch} from 'vue';
import Icon from './ui/Icon.vue';
import {supabase} from '../supabaseClient.js';
import {dobRowsGuardrailReasons,dobAllowedRows} from '../dobOnePosition.js';
import {dobGuardrailsToRow,dobGuardrailsFromRow,dobRuleActive,dobPartialText,dobEntryWindowOverlaps,dobSortEntryWindows,DOB_COUNTER_DOB_MODES,DOB_COUNTER_DOB_MODE_LABELS,DOB_COUNTER_CANDLES_MODES,DOB_COUNTER_CANDLES_MODE_LABELS,DOB_POI_MATCH_MODE_LABELS,dobRowConfigTpR,dobCounterImpulseText,DOB_COUNTER_FVG_WHEN,DOB_COUNTER_FVG_WHEN_LABELS,DOB_COUNTER_PA_PATTERNS} from '../dobGuardrails.js';
import {dobPriceUnitLabel} from '../dobOpposingM1Fvg.js';
import {SL_ALGO_DEFAULT,SL_ALGO_V1,SL_ALGO_POI_TYPES,slAlgoText} from '../slAlgo.js';
import {dobIntradayWinrate} from '../dobIntraday.js';
import {DOB_LQ_MATCH_LEVELS} from '../dobLqSweepPoi.js';
import {dobFeaturesOf,dobFeature,dobPoiFeature,DOB_BREAKEVEN_AT_R_LEVELS,DOB_OPPOSING_M1_FVG_KEY,DOB_COUNTER_PA_KEY,DOB_COUNTER_PA_WINDOW} from '../dobTradeFeatures.js';
import {dobRowConfigScore,dobHasPartialData} from '../dobPartialProfit.js';
import {dobSignedR,dobPct,dobHasSwingStopVariant} from '../dobTradeStatistics.js';
import {dobTotalStats,DOB_ZONE_AGE_BUCKETS,DOB_HALVES,dobTradeHalf,dobTradesPerWeek,dobPerWeekText,dobPerWeekTitle} from '../dobTradeStatistics.js';
import {DOB_MAX_R_STEPS} from '../dobMaxR.js';
import {minutesToTimeInput,timeInputToMinutes} from '../chartTimeUtils.js';
import DobStatCell from './DobStatCell.vue';
import {useLocalStorageRef} from '../composables/useLocalStorageRef.js';
import WeekdayToggles from './WeekdayToggles.vue';
import {dobPoiTypeLabel} from '../dobPoiType.js';

// Setup-Konfiguration je Instrument und POI-Art bearbeiten (Tabelle dob_guardrails, Speichern trifft nur die eigene POI-Art). Der Entwurf wirkt sofort als Vorschau auf die Seite
// (update:draft); nur „Speichern“ schreibt ihn in die DB und damit in den Watcher. „Sperren anwenden“ ist ein reiner Ansichtsschalter.
// Darunter die Halbjahre je Sperrgruppe: Sperren aus denselben Daten schönen die Winrate, ein Effekt, der nur in einem Halbjahr trägt,
// ist eher Zufall.
// periodOf(half): Zeitraum der Halbjahres-Spalte (dobStatPeriod) für Ø Trades/Woche.
const props=defineProps({instrument:String,poiType:String,config:Object,rows:Array,targets:Array,open:Boolean,apply:Boolean,periodOf:Function});
const emit=defineEmits(['saved','toggle','update:draft','update:apply']);
const MONTHS=['Jan','Feb','Mär','Apr','Mai','Jun','Jul','Aug','Sep','Okt','Nov','Dez'];
const AGE_OPTIONS=DOB_ZONE_AGE_BUCKETS.slice(0,-1).map(([label,max])=>[max,`≥ ${label.split('–').at(-1).replace('< ','')}`]);
const TP_OPTIONS=DOB_MAX_R_STEPS.filter(r=>r>=1);
// Über die DB-Form normalisieren, damit Entwurf und gespeicherter Stand dieselbe Gestalt haben (abgeleitete Sperrliste inklusive).
// Fenster nach Startzeit, solange sich keine überlappen (dobSortEntryWindows); gespeicherter und Entwurfsstand gleich sortiert, sonst wäre er „ungespeichert“.
const clone=c=>{const copy=JSON.parse(JSON.stringify(dobGuardrailsFromRow(dobGuardrailsToRow(props.instrument,c,props.poiType))));
 copy.entryWindows=dobSortEntryWindows(copy.entryWindows);return copy;};
const sortWindows=()=>{draft.value.entryWindows=dobSortEntryWindows(draft.value.entryWindows);};
function addWindow(){draft.value.entryWindows.push({from:600,to:660,action:'block',enabled:false});sortWindows();}
const overlaps=computed(()=>dobEntryWindowOverlaps(draft.value.entryWindows));
const span=w=>`${minutesToTimeInput(w.from)}–${minutesToTimeInput(w.to)}`;
const draft=ref(clone(props.config));
watch(()=>props.config,c=>{draft.value=clone(c);});
const dirty=computed(()=>JSON.stringify(clone(draft.value))!==JSON.stringify(clone(props.config)));
watch(draft,d=>emit('update:draft',clone(d)),{deep:true,immediate:true});
const saving=ref(false),error=ref('');
// Regeln nach Kategorie auf-/zuklappbar (Übersicht); Zustand bleibt über Reloads. Ganzes Objekt ersetzen, der Speicher-watch ist nicht deep.
const catOpen=useLocalStorageRef('dobConfigCategoriesOpen',{times:true,pa:true,risk:true,poi:true,alarm:true});
const setCatOpen=(key,open)=>{if(catOpen.value[key]!==open)catOpen.value={...catOpen.value,[key]:open};};
function setWindow(i,side,value){const minutes=timeInputToMinutes(value);if(Number.isFinite(minutes)){draft.value.entryWindows[i][side]=minutes;sortWindows();}}
function setAction(w,action){w.action=action;if(action==='tp'&&!Number.isFinite(w.tpR))w.tpR=draft.value.defaultTpR;if(action==='block')delete w.tpR;}
function setRuleActive(w,on){if(on)delete w.enabled;else w.enabled=false;}
// Mindestalter an/aus: aus setzt den wirksamen Wert auf null, der gemerkte Wert bleibt fürs Wiedereinschalten.
const zoneAgeOn=computed(()=>draft.value.minZoneAgeSeconds!=null);
function setZoneAgeOn(on){const d=draft.value;d.minZoneAgeSavedSeconds??=AGE_OPTIONS[0][0];d.minZoneAgeSeconds=on?d.minZoneAgeSavedSeconds:null;}
function setZoneAge(value){const d=draft.value;d.minZoneAgeSavedSeconds=value;if(d.minZoneAgeSeconds!=null)d.minZoneAgeSeconds=value;}
function toggleMonth(m){const list=draft.value.blockedMonths;draft.value.blockedMonths=list.includes(m)?list.filter(x=>x!==m):[...list,m].sort((a,b)=>a-b);}
async function save(){
 saving.value=true;error.value='';
 const {error:e}=await supabase.from('dob_guardrails').upsert({...dobGuardrailsToRow(props.instrument,draft.value,props.poiType),updated_at:new Date().toISOString()});
 saving.value=false;
 if(e){error.value=e.message;return;}
 emit('saved',clone(draft.value));
}

const REASONS={blockedMonth:'gesperrt: Monat',blockedZoneAge:'gesperrt: Zonenalter',blockedEntryHour:'gesperrt: Uhrzeit',counterDob:'gesperrt: Gegen-DOB',counterCandles:'gesperrt: Gegenkerzen',counterPa:'gesperrt: Gegen-PA',counterImpulse:'gesperrt: Gegenimpuls',counterFvg:'gesperrt: Gegen-FVG M1',poiMatch:'gesperrt: POI-Verbindung',openPosition:'gesperrt: Position läuft noch'};
const configTp=row=>dobRowConfigScore(draft.value,row);
// Erlaubt und je Sperrgrund getrennt, jeweils Jan–Jun / Jul–Dez, alle Routen, feste Ziele und TP nach Konfig.
const robustness=computed(()=>{
 const groups=new Map([['allowed',[]],...Object.keys(REASONS).map(r=>[r,[]])]);
 const reasons=dobRowsGuardrailReasons(draft.value,props.rows);
 for(const row of props.rows)groups.get(reasons.get(row)??'allowed').push(row);
 return [...groups].filter(([key,list])=>key==='allowed'||list.length).map(([key,list])=>({key,label:REASONS[key]??'erlaubt',
  halves:DOB_HALVES.map(h=>{const part=list.filter(r=>dobTradeHalf(r)===h);
   return {n:part.length,perWeek:dobTradesPerWeek(part,props.periodOf(h)),config:dobTotalStats(part,configTp),targets:props.targets.map(t=>({...t,s:dobTotalStats(part,t.k)}))};})}));
});
// Was eine Regel allein bringt: ΣR nach Konfig (erlaubte Trades, TP je Fenster) mit gegen ohne diese Regel; bei abgeschalteten Regeln
// „mit eingeschaltet“ gegen den aktuellen Stand. Alle Routen, alle Trades des Jahres.
const configSumR=cfg=>dobTotalStats(dobAllowedRows(cfg,props.rows),r=>dobRowConfigScore(cfg,r)).sumR;
// Gegen-DOB-Status gibt es nur im v3-Lauf; in älteren Läufen bleibt der Schalter ohne Wirkung und wird ausgeblendet.
const hasCounterDob=computed(()=>props.rows.some(r=>r.counter_dob_status!=null));
const modeImpacts=computed(()=>Object.fromEntries(DOB_COUNTER_DOB_MODES.map(m=>[m,configSumR({...draft.value,counterDobMode:m})])));
// Gegenkerzen-Merkmal (features) gibt es erst ab dem v3-Fill mit features; ältere Läufe blenden den Schalter aus.
const hasCounterCandles=computed(()=>props.rows.some(r=>dobFeature(dobFeaturesOf(r),'counterCandles3')!=null));
// POI-Verbindung (nur LQ-Sweep-Läufe, features.poi_match): welche Stufe LS-Reaktion ↔ DOB noch zählt.
const hasPoiMatch=computed(()=>props.rows.some(r=>dobPoiFeature(dobFeaturesOf(r),'match')!=null));
const matchImpacts=computed(()=>Object.fromEntries(DOB_LQ_MATCH_LEVELS.map(m=>[m,configSumR({...draft.value,poiMatchMode:m})])));
// SL-Algo: Methodenwahl nur in Läufen mit swing_*-Spalten (HTF-OB ab dem Fill mit SL-Algo 1.0). Bewertet wird nach Winrate
// (TPs noch unkoordiniert), daneben die Winrate nur mit Intraday-Wins (src/dobIntraday.js).
const SL_ALGOS=[SL_ALGO_DEFAULT,SL_ALGO_V1];
const setSlAlgoPoiType=(poiType,on)=>{const set=new Set(draft.value.slAlgo.poiTypes??[]);on?set.add(poiType):set.delete(poiType);
 draft.value.slAlgo={...draft.value.slAlgo,poiTypes:SL_ALGO_POI_TYPES.filter(p=>set.has(p))};};
const hasSwingStop=computed(()=>props.rows.some(dobHasSwingStopVariant));
// Wirkung für die POI-Familie dieses Panels (seine Zeilen sind nur diese Familie), unabhängig von den Häkchen.
const slAlgoImpacts=computed(()=>SL_ALGOS.map(algo=>{const slAlgo=algo.method==='dob'?algo:{...algo,poiTypes:[props.poiType]},cfg={...draft.value,slAlgo},rows=dobAllowedRows(cfg,props.rows);
 return {...dobTotalStats(rows,r=>dobRowConfigScore(cfg,r)),intraday:dobIntradayWinrate(rows,cfg,r=>dobRowConfigTpR(cfg,r)).winrate};}));
// Gegenimpuls (v3d-Merkmal): Wirkung als WR · Max-DD · ΣR (Bewertung nach Winrate), aus gegen an mit der eingestellten Schwelle.
const hasCounterImpulse=computed(()=>props.rows.some(r=>dobFeaturesOf(r).counter_impulse!==undefined));
const configStats=cfg=>dobTotalStats(dobAllowedRows(cfg,props.rows),r=>dobRowConfigScore(cfg,r));
const impulseImpacts=computed(()=>[false,true].map(enabled=>configStats({...draft.value,counterImpulse:{...draft.value.counterImpulse,enabled}})));
// Gegen-FVG M1 (Merkmal ab Backfill v3d): Wirkung wie beim Gegenimpuls.
const hasCounterFvg=computed(()=>props.rows.some(r=>dobFeaturesOf(r)[DOB_OPPOSING_M1_FVG_KEY]!==undefined));
const fvgImpacts=computed(()=>[false,true].map(enabled=>configStats({...draft.value,counterFvg:{...draft.value.counterFvg,enabled}})));
// Gegen-Price-Action (Merkmal ab Nachtrag): Wirkung wie beim Gegenimpuls.
const hasCounterPa=computed(()=>props.rows.some(r=>dobFeaturesOf(r)[DOB_COUNTER_PA_KEY]!==undefined));
const paImpacts=computed(()=>[false,true].map(enabled=>configStats({...draft.value,counterPa:{...draft.value.counterPa,enabled}})));
// Eine Position gleichzeitig: gilt für jeden Lauf, deshalb ist Risk-Management immer sichtbar.
const onePositionImpacts=computed(()=>[false,true].map(onePosition=>configStats({...draft.value,onePosition})));
const candleImpacts=computed(()=>Object.fromEntries(DOB_COUNTER_CANDLES_MODES.map(m=>[m,configSumR({...draft.value,counterCandlesMode:m})])));
// Teilprofit: nur Stufen, deren Rest-Verlauf (SL auf Entry) der Lauf gespeichert hat; ohne SL-auf-Entry reicht max_r für jede Stufe.
const partialLevels=computed(()=>DOB_BREAKEVEN_AT_R_LEVELS.filter(r=>dobHasPartialData(props.rows,r)));
const partialOptions=computed(()=>[null,...partialLevels.value]);
const partialImpacts=computed(()=>partialOptions.value.map(atR=>configSumR({...draft.value,partialAtR:atR})));
const ruleImpacts=computed(()=>{
 const current=configSumR(draft.value);
 return draft.value.entryWindows.map((w,i)=>{
  const toggled={...draft.value,entryWindows:draft.value.entryWindows.map((x,j)=>j===i?{...x,enabled:!dobRuleActive(x)}:x)};
  const other=configSumR(toggled);
  return dobRuleActive(w)?current-other:other-current;
 });
});
</script>
<template>
  <details class="setup-config" :open="open" @toggle="emit('toggle',$event.target.open)">
    <summary><h2>Setup-Konfiguration ({{ instrument }}) · {{ dobPoiTypeLabel(poiType) }}</h2>
      <label class="apply" @click.stop><input type="checkbox" :checked="apply" @change="emit('update:apply',$event.target.checked)"> Sperren anwenden (nur Ansicht)</label>
      <span v-if="dirty" class="unsaved">nicht gespeichert</span></summary>
    <div class="editor">
      <details class="category" :open="catOpen.times" @toggle="setCatOpen('times',$event.target.open)">
        <summary>Trading-Zeiten</summary>
        <div class="rules">
          <fieldset class="windows"><legend>Entry-Zeitfenster (Berlin, bis exklusiv, erstes passendes gilt)</legend>
            <div v-for="(w,i) in draft.entryWindows" :key="i" class="window" :class="{off:!dobRuleActive(w)}">
              <input type="checkbox" :checked="dobRuleActive(w)" :aria-label="`Fenster ${w.label??i+1} an`" title="Regel an/aus, Werte bleiben" @change="setRuleActive(w,$event.target.checked)">
              <span v-if="w.label" class="window-label">{{ w.label }}</span>
              <WeekdayToggles v-if="w.days" :days="w.days" @update:days="d=>{w.days=d;}" />
              <input type="time" :value="minutesToTimeInput(w.from)" :aria-label="`Fenster ${i+1} von`" @change="setWindow(i,'from',$event.target.value)"> –
              <input type="time" :value="minutesToTimeInput(w.to)" :aria-label="`Fenster ${i+1} bis`" @change="setWindow(i,'to',$event.target.value)">
              <select :value="w.action" :aria-label="`Fenster ${i+1} Regel`" @change="setAction(w,$event.target.value)"><option value="block">Sperre</option><option value="tp">TP</option></select>
              <select v-if="w.action==='tp'" v-model.number="w.tpR" :aria-label="`Fenster ${i+1} TP`"><option v-for="r in TP_OPTIONS" :key="r" :value="r">{{ r.toLocaleString('de-DE') }}R</option></select>
              <button type="button" :aria-label="`Fenster ${i+1} entfernen`" @click="draft.entryWindows.splice(i,1)"><Icon name="close" /></button>
              <span class="impact" :class="ruleImpacts[i]>0?'positive':ruleImpacts[i]<0?'negative':''" :title="dobRuleActive(w)?'ΣR nach Konfig mit gegen ohne diese Regel':'ΣR, wenn diese Regel eingeschaltet wäre'">{{ dobRuleActive(w)?'bringt':'brächte' }} {{ dobSignedR(ruleImpacts[i]) }} R</span>
              <span v-if="overlaps[i].length" class="overlap" role="note">überlappt mit {{ overlaps[i].map(j=>span(draft.entryWindows[j])).join(', ') }} · das obere Fenster gilt, deshalb nicht nach Zeit sortiert</span>
            </div>
            <button type="button" @click="addWindow">+ Zeitfenster</button>
            <label>sonst TP <select v-model.number="draft.defaultTpR" aria-label="Default-TP"><option v-for="r in TP_OPTIONS" :key="r" :value="r">{{ r.toLocaleString('de-DE') }}R</option></select></label>
          </fieldset>
          <fieldset><legend>Gesperrte Monate (Entry, Berlin)</legend>
            <label v-for="(name,i) in MONTHS" :key="name"><input type="checkbox" :checked="draft.blockedMonths.includes(i+1)" @change="toggleMonth(i+1)"> {{ name }}</label>
          </fieldset>
        </div>
      </details>
      <details v-if="hasCounterCandles||hasCounterPa||hasCounterImpulse||hasCounterFvg" class="category" :open="catOpen.pa" @toggle="setCatOpen('pa',$event.target.open)">
        <summary>Price Action vor Entry</summary>
        <div class="rules">
          <fieldset v-if="hasCounterCandles"><legend>Gegenkerzen vor Entry (letzte geschlossene M5)</legend>
            <label v-for="m in DOB_COUNTER_CANDLES_MODES" :key="m"><input type="radio" name="counterCandlesMode" :value="m" v-model="draft.counterCandlesMode"> {{ DOB_COUNTER_CANDLES_MODE_LABELS[m] }}
              <span class="impact" title="ΣR nach Konfig mit dieser Stellung">{{ dobSignedR(candleImpacts[m]) }} R</span></label>
          </fieldset>
          <fieldset v-if="hasCounterPa"><legend>Gegen-Price-Action vor Entry (Muster gegen den Trade in den letzten geschlossenen M5)</legend>
            <label><input type="checkbox" v-model="draft.counterPa.enabled"> sperrt in den letzten</label>
            <select v-model.number="draft.counterPa.window" aria-label="Fenster in M5-Kerzen"><option v-for="k in DOB_COUNTER_PA_WINDOW" :key="k" :value="k">{{ k }}</option></select> M5 bei
            <template v-for="p in DOB_COUNTER_PA_PATTERNS" :key="p.type">
              <label v-if="p.multi">ab <input type="number" min="0" step="1" class="atr" :value="draft.counterPa.min[p.type]" :aria-label="`Mindestzahl ${p.label}`" @change="e=>{const v=Number(e.target.value);if(Number.isInteger(v)&&v>=0)draft.counterPa.min[p.type]=v;else e.target.value=draft.counterPa.min[p.type];}"> {{ p.label }} (0 = aus)</label>
              <label v-else :title="draft.counterPa.window<3?'Ein Star braucht 3 Kerzen im Fenster':''"><input type="checkbox" :disabled="draft.counterPa.window<3" :checked="draft.counterPa.min[p.type]>0" @change="e=>{draft.counterPa.min[p.type]=e.target.checked?1:0;}"> {{ p.label }}</label>
            </template>
            <span v-for="(s,i) in paImpacts" :key="i" class="impact" :title="`Erlaubte Trades nach Konfig ${i?'mit':'ohne'} dieser Sperre`">{{ i?'an':'aus' }}: WR {{ dobPct(s.winrate) }} · Max-DD {{ s.maxDd }} R · {{ dobSignedR(s.sumR) }} R · n {{ s.success+s.loss }}</span>
          </fieldset>
          <fieldset v-if="hasCounterImpulse"><legend>Gegenimpuls vor Entry (Gegenbewegung bis Entry in H1-ATR)</legend>
            <label><input type="checkbox" v-model="draft.counterImpulse.enabled"> sperrt ab</label>
            <input type="number" min="0.1" step="0.1" class="atr" :value="draft.counterImpulse.atr" aria-label="Gegenimpuls-Schwelle in H1-ATR" @change="e=>{const v=Number(e.target.value);if(v>0)draft.counterImpulse.atr=v;else e.target.value=draft.counterImpulse.atr;}"> H1-ATR
            <label><input type="checkbox" v-model="draft.counterImpulse.noPivot"> nur ohne Zwischen-Pivot (M5 P5)</label>
            <span v-for="(s,i) in impulseImpacts" :key="i" class="impact" :title="`Erlaubte Trades nach Konfig ${i?'mit':'ohne'} dieser Sperre`">{{ i?'an':'aus' }}: WR {{ dobPct(s.winrate) }} · Max-DD {{ s.maxDd }} R · {{ dobSignedR(s.sumR) }} R · n {{ s.success+s.loss }}</span>
          </fieldset>
          <fieldset v-if="hasCounterFvg"><legend>Gegen-FVG M1 vor Entry (nächste Gegen-FVG vor der Entry-Nase der OB2-Reaktion)</legend>
            <label><input type="checkbox" v-model="draft.counterFvg.enabled"> sperrt, wenn</label>
            <label v-for="w in DOB_COUNTER_FVG_WHEN" :key="w"><input type="radio" name="counterFvgWhen" :value="w" v-model="draft.counterFvg.when"> {{ DOB_COUNTER_FVG_WHEN_LABELS[w] }}</label>
            ab <input type="number" min="0" step="0.1" class="atr" :value="draft.counterFvg.minSize" aria-label="Mindestgröße der Gegen-FVG" @change="e=>{const v=Number(e.target.value);if(e.target.value!==''&&v>=0)draft.counterFvg.minSize=v;else e.target.value=draft.counterFvg.minSize;}"> {{ dobPriceUnitLabel(instrument) }}
            <span v-for="(s,i) in fvgImpacts" :key="i" class="impact" :title="`Erlaubte Trades nach Konfig ${i?'mit':'ohne'} dieser Sperre`">{{ i?'an':'aus' }}: WR {{ dobPct(s.winrate) }} · Max-DD {{ s.maxDd }} R · {{ dobSignedR(s.sumR) }} R · n {{ s.success+s.loss }}</span>
          </fieldset>
        </div>
      </details>
      <details class="category" :open="catOpen.risk" @toggle="setCatOpen('risk',$event.target.open)">
        <summary>Risk-Management</summary>
        <div class="rules">
          <fieldset><legend>Positionen (je Instrument und POI-Art)</legend>
            <label><input type="checkbox" v-model="draft.onePosition"> Eine Position gleichzeitig (Entry während laufender Position sperren)</label>
            <span v-for="(s,i) in onePositionImpacts" :key="i" class="impact" :title="`Erlaubte Trades nach Konfig ${i?'mit':'ohne'} dieser Sperre`">{{ i?'an':'aus' }}: WR {{ dobPct(s.winrate) }} · Max-DD {{ s.maxDd }} R · {{ dobSignedR(s.sumR) }} R · n {{ s.success+s.loss }}</span>
          </fieldset>
          <fieldset v-if="partialLevels.length"><legend>Teilprofit (Rest bis zum Konfig-TP; TP ≤ Stufe: alles beim TP)</legend>
            <label v-for="(atR,i) in partialOptions" :key="String(atR)"><input type="radio" name="partialAtR" :value="atR" v-model="draft.partialAtR">
              {{ atR==null?'aus':dobPartialText({atR,pct:draft.partialPct,be:draft.partialBe}) }}
              <span class="impact" title="ΣR nach Konfig mit dieser Stellung">{{ dobSignedR(partialImpacts[i]) }} R</span></label>
            <label>Anteil <select v-model.number="draft.partialPct" aria-label="Teilprofit-Anteil"><option v-for="p in [25,33,50,70]" :key="p" :value="p">{{ p }} %</option></select></label>
            <label><input type="checkbox" v-model="draft.partialBe"> danach SL auf Entry</label>
          </fieldset>
          <fieldset v-if="hasSwingStop"><legend>SL-Algo (bei Anti-Confluence „breit“: FVG/OB gegen den Trade)</legend>
            <label v-for="(algo,i) in SL_ALGOS" :key="algo.method"><input type="radio" name="slAlgo" :checked="draft.slAlgo?.method===algo.method" @change="draft.slAlgo={...algo}"> {{ slAlgoText(algo) }}
              <span class="impact" title="Winrate, Winrate nur mit Wins bis NY-Close und ΣR nach Konfig mit dieser Methode">WR {{ dobPct(slAlgoImpacts[i].winrate) }} · intraday {{ dobPct(slAlgoImpacts[i].intraday) }} · {{ dobSignedR(slAlgoImpacts[i].sumR) }} R</span></label>
            <template v-if="draft.slAlgo?.method==='structure_p2'">gilt für
              <label v-for="p in SL_ALGO_POI_TYPES" :key="p"><input type="checkbox" :checked="(draft.slAlgo.poiTypes??[]).includes(p)" @change="setSlAlgoPoiType(p,$event.target.checked)"> {{ dobPoiTypeLabel(p) }}</label>
            </template>
          </fieldset>
        </div>
      </details>
      <details class="category" :open="catOpen.poi" @toggle="setCatOpen('poi',$event.target.open)">
        <summary>POI und Struktur</summary>
        <div class="rules">
          <fieldset><legend>POI-Zone bis Retest</legend>
            <label><input type="checkbox" :checked="zoneAgeOn" @change="setZoneAgeOn($event.target.checked)"> Mindestalter</label>
            <select :value="draft.minZoneAgeSavedSeconds??AGE_OPTIONS[0][0]" :disabled="!zoneAgeOn" aria-label="Mindestalter" @change="setZoneAge(Number($event.target.value))"><option v-for="[value,label] in AGE_OPTIONS" :key="label" :value="value">{{ label }}</option></select>
            <p class="note">Trades ohne bekanntes Zonenalter (v0, ohne Retest) sperrt das nicht.</p>
          </fieldset>
          <fieldset v-if="hasCounterDob"><legend>Gegen-DOB seit POI-Retest</legend>
            <label v-for="m in DOB_COUNTER_DOB_MODES" :key="m"><input type="radio" name="counterDobMode" :value="m" v-model="draft.counterDobMode"> {{ DOB_COUNTER_DOB_MODE_LABELS[m] }}
              <span class="impact" title="ΣR nach Konfig mit diesem Modus">{{ dobSignedR(modeImpacts[m]) }} R</span></label>
          </fieldset>
          <fieldset v-if="hasPoiMatch"><legend>POI-Verbindung LS-Reaktion ↔ OB1/OB2</legend>
            <label v-for="m in DOB_LQ_MATCH_LEVELS" :key="m"><input type="radio" name="poiMatchMode" :value="m" v-model="draft.poiMatchMode"> {{ DOB_POI_MATCH_MODE_LABELS[m] }}
              <span class="impact" title="ΣR nach Konfig mit dieser Stellung">{{ dobSignedR(matchImpacts[m]) }} R</span></label>
          </fieldset>
        </div>
      </details>
      <details class="category" :open="catOpen.alarm" @toggle="setCatOpen('alarm',$event.target.open)">
        <summary>Alarme</summary>
        <div class="rules">
          <fieldset><legend>Telegram-Alarme</legend>
            <label><input type="checkbox" v-model="draft.alarmEnabled"> Alarme dieser POI-Art senden (aus = nur Protokoll)</label>
          </fieldset>
        </div>
      </details>
      <div class="actions">
        <button type="button" :disabled="!dirty||saving" @click="save">{{ saving?'Speichert…':'Speichern' }}</button>
        <button type="button" :disabled="!dirty||saving" @click="draft=clone(config)">Verwerfen</button>
        <span v-if="dirty" class="note">Entwurf wirkt nur als Vorschau auf dieser Seite, der Watcher nutzt den gespeicherten Stand.</span><span v-if="error" role="alert" class="error">{{ error }}</span>
      </div>
    </div>
    <h3>Halbjahre zur Konfig{{ dirty?' (Entwurf)':'' }}</h3>
    <p class="note">Sperren aus denselben Daten schönen die Winrate. Trägt eine Sperrgruppe nur in einem Halbjahr, ist sie eher Zufall; kleine n sagen wenig. „Konfig“ = TP aus der Regel des Entry-Fensters, sonst Default-TP.</p>
    <div class="scroll"><table>
      <thead><tr><th scope="col" rowspan="2">Gruppe</th><th v-for="h in ['Jan–Jun','Jul–Dez']" :key="h" scope="colgroup" :colspan="3+targets.length">{{ h }}</th></tr>
        <tr><template v-for="h in 2" :key="h"><th scope="col">n</th><th scope="col" title="Ø Trades je Kalenderwoche (erste bis letzte Woche mit Trades im Halbjahr, Berlin)">Ø/Wo</th><th scope="col">Konfig · Σ R</th><th v-for="t in targets" :key="t.name" scope="col">{{ t.k }}R · Σ R</th></template></tr></thead>
      <tbody><tr v-for="g in robustness" :key="g.key"><th scope="row">{{ g.label }}</th>
        <template v-for="(part,h) in g.halves" :key="h"><td>{{ part.n }}</td><td :title="dobPerWeekTitle(part.perWeek)">{{ dobPerWeekText(part.perWeek) }}</td><td class="config"><DobStatCell :stats="part.config" /></td><td v-for="t in part.targets" :key="t.name"><DobStatCell :stats="t.s" :k="t.k" /></td></template></tr></tbody>
    </table></div>
  </details>
</template>
<style scoped>
.setup-config{background:#1e222d;border:1px solid #2a2e39;border-radius:4px;padding:12px 16px;margin:16px 0}summary{cursor:pointer}summary h2{display:inline;font-size:15px;font-weight:600}h3{font-size:14px;margin:16px 0 4px}.note{font-size:13px;color:#b1b7c5}.editor{display:flex;flex-direction:column;gap:8px;margin-top:12px}.category{border:1px solid #2a2e39;border-radius:4px;padding:6px 12px}.category>summary{font-size:14px;font-weight:600;padding:2px 0}.rules{display:flex;flex-wrap:wrap;gap:12px;align-items:flex-start;margin:8px 0 4px}fieldset{border:1px solid #2a2e39;border-radius:4px;padding:8px 12px;font-size:13px;display:flex;flex-wrap:wrap;gap:8px;align-items:center}fieldset.windows{flex-direction:column;align-items:flex-start}legend{color:#b1b7c5}.atr{width:64px}.window{display:flex;gap:6px;align-items:center}.window.off>:not(input[type=checkbox]):not(.impact){opacity:.45}.impact{font-size:12px;margin-left:6px}.overlap{font-size:12px;color:#f5a623}.window-label{min-width:120px;color:#b1b7c5}.positive{color:var(--positive)}.negative{color:var(--negative)}input[type=time],input[type=number],select,button{background:#131722;color:#d1d4dc;border:1px solid #434651;padding:4px 8px;border-radius:4px}button{cursor:pointer}button:disabled{opacity:.5;cursor:default}.apply{margin:0 12px;font-size:13px;color:#d1d4dc;cursor:pointer}label:has(>input[type=checkbox],>input[type=radio]),input[type=checkbox],input[type=radio]{cursor:pointer}.unsaved{margin-left:8px;padding:2px 8px;border-radius:10px;background:#f5a623;color:#131722;font-size:12px;font-weight:600}.actions{display:flex;gap:8px;align-items:center;width:100%}.error{color:#ff8b91}.scroll{overflow-x:auto}table{border-collapse:collapse;font-size:13px;min-width:100%}th,td{padding:6px 10px;border-bottom:1px solid #2a2e39;text-align:right;white-space:nowrap}th[scope=row],thead th:first-child{text-align:left}td.config{background:rgba(145,184,255,.08)}:is(button,select,input,summary):focus-visible{outline:2px solid #91b8ff;outline-offset:2px}
</style>
