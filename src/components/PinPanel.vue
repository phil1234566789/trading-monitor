<script setup>
import CopyButton from "./ui/CopyButton.vue";
import Icon from "./ui/Icon.vue";
import { computed, ref, nextTick, onUnmounted } from "vue";
import {isChartOrderBlockTimeframe} from '../chartOrderBlockPin.js';
import {formatDatedTime} from '../berlinTime.js';
import {dobChartLink,DOB_OUTCOME_LABELS} from '../dobTradeStatistics.js';
import { simulationPinStageLabel, simulationPinOutcomeLabel } from "../simulationPinPresentation.js";
import { fmtPrice, pricePrecisionForInstrument } from "../format.js";
import PinTypeChips from './PinTypeChips.vue';
import { chartObjectLabel } from "../chartObjectRegistry.js";
import PinListFilter from "./PinListFilter.vue";
import { filterPins, pinInstrument, pinTime, pinTypeKey, pinTypeName } from "../pinListFilter.js";
import { useLocalStorageRef } from "../composables/useLocalStorageRef.js";
import { berlinDateStrFor, berlinDayRangeUtcMs } from "../berlinTime.js";
import {tradeSetupSourceDetails} from '../tradeSetupSourcePresentation.js';
import {COPIED_FEEDBACK_MS} from '../priceChartConstants.js';

// Pin-Kontext-Modal (Chat 2026-08-01) — "genau wie bei Metadaten" (Philip), daher derselbe
// MetadataPanel.vue-Rahmen (Drag/Resize/Close) wie beim Debug-Metadaten-Panel. kind="trade_position"
// wird gegen die in Dashboard.vue bereits geladenen `trades` gekreuzt (kein Zweit-Fetch nötig,
// siehe dort); kind="ob_zone" bringt seine Anzeige-Felder schon über den Eintrag selbst mit
// (pinContext.js embedded ob_zones direkt in fetchPinContext, da es dafür in Dashboard.vue
// keine bereits geladene reaktive Liste gibt wie bei trades).
const props = defineProps({
  entries: { type: Array, required: true },
  trades: { type: Array, required: true },
  // { entryId, message } | null (Chat 2026-08-18, siehe Dashboard.vue: onSelectPin) — kurzer
  // Hinweis unter EINER Zeile, wenn ein Klick nicht zum Chart springen konnte, weil Instrument/
  // Timeframe gerade nicht passen (Philip-Entscheidung: kein automatischer Wechsel, siehe Task
  // "Pin-Kontext: Listen-Hover hebt Chart-Highlight hervor, Klick springt hin").
  mismatchHint: { type: Object, default: null },
  currentSymbol: { type: String, default: null },
});
// "hover" (Chat 2026-08-18): row.entry oder null bei mouseleave — treibt den Auswahl-Halo im Chart
// (siehe Dashboard.vue: onPinHover/hoveredPin*-Props an PriceChart.vue). "select": Klick auf eine
// Zeile (außerhalb von Notiz-Textarea/🗑-Button, siehe onEntryClick) — springt im Chart hin.
const emit = defineEmits(["remove", "update-note", "update-type", "hover", "select"]);

const OUTCOME_LABEL = { win: "Win", loss: "Loss", open: "Offen" };
const copyStatus = ref(null);
let copyTimer, copySequence = 0;
onUnmounted(() => { clearTimeout(copyTimer); copySequence++; });

async function copyPinId(id, event) {
  const request = ++copySequence, card = event.currentTarget.closest('.pin-panel-entry');
  clearTimeout(copyTimer);
  copyStatus.value = { id, state: 'copying' };
  try {
    await navigator.clipboard.writeText(String(id));
    if (request !== copySequence) return;
    copyStatus.value = { id, state: 'copied' };
    copyTimer = setTimeout(() => { copyStatus.value = null; }, COPIED_FEEDBACK_MS);
  } catch {
    if (request !== copySequence) return;
    copyStatus.value = { id, state: 'failed' };
    await nextTick();
    if (request !== copySequence) return;
    const input = card.querySelector('.pin-id-fallback');
    input?.focus(); input?.select();
  }
}

// Filter je Browser gemerkt (useLocalStorageRef kapselt Lesen/Schreiben in try/catch). instruments null = das gerade
// angezeigte Instrument; Vorgaben rechnen bei jeder Auswertung neu, damit „7 Tage“ mitläuft.
const storedFilter = useLocalStorageRef("pinListFilter", { instruments: null, types: [], preset: null, from: null, to: null });
const effectiveInstruments = computed(() => storedFilter.value.instruments ?? (props.currentSymbol ? [props.currentSymbol] : []));
const activeFilter = computed(() => {
  const f = storedFilter.value, now = Date.now() / 1000;
  const range = f.preset === "week" ? { from: now - 7 * 86400, to: null }
    : f.preset === "month" ? { from: berlinDayRangeUtcMs(`${berlinDateStrFor(now).slice(0, 8)}01`).startUtcMs / 1000, to: null }
    : { from: f.from, to: f.to };
  return { instruments: effectiveInstruments.value, types: f.types ?? [], ...range };
});
const dateFilterActive = computed(() => activeFilter.value.from != null || activeFilter.value.to != null);
const instrumentOptions = computed(() =>
  [...new Set([props.currentSymbol, ...props.entries.map((e) => pinInstrument(e, props.trades))].filter(Boolean))].sort());
const typeOptions = computed(() => {
  const counts = new Map();
  for (const e of props.entries) counts.set(pinTypeKey(e), (counts.get(pinTypeKey(e)) ?? 0) + 1);
  return [...counts].map(([key, count]) => ({ key, name: pinTypeName(key), count })).sort((a, b) => a.name.localeCompare(b.name, "de"));
});
const filteredEntries = computed(() => filterPins(props.entries, activeFilter.value, props.trades));

const rows = computed(() =>
  filteredEntries.value.map((entry) => ({
    timeFromCreatedAt: dateFilterActive.value && pinTime(entry, props.trades).fromCreatedAt,
    entry,
    trade: entry.kind === "trade_position" ? props.trades.find((t) => t.id === entry.tradePositionId) : null,
  })),
);

let noteSaveTimers = {};
function onNoteInput(entryId, value) {
  clearTimeout(noteSaveTimers[entryId]);
  noteSaveTimers[entryId] = setTimeout(() => emit("update-note", entryId, value), 500);
}

// Klick soll NUR bei einem Klick auf die Zeile selbst (Header/Preise) springen, nicht beim Tippen
// in der Notiz oder beim Entfernen — .closest() statt @click.stop an jeder einzelnen Stelle, damit
// die acht kind-spezifischen Templates oben nicht alle einzeln angefasst werden müssen.
function onEntryClick(event, entry) {
  if (event.target.closest("textarea, button")) return;
  emit("select", entry);
}
</script>

<template>
  <div>
  <PinListFilter v-if="entries.length" v-model="storedFilter" :instruments="effectiveInstruments" :instrument-options="instrumentOptions"
    :type-options="typeOptions" :shown="rows.length" :total="entries.length" />
  <div v-if="entries.length && rows.length === 0" class="pin-panel-empty">Keine Pins für diesen Filter.</div>
  <div v-else-if="rows.length === 0" class="pin-panel-empty">
    Noch nichts an Lana übergeben — Rechtsklick auf eine Trades-Zeile, einen Chart-Marker, eine
    OB-Zone (auch M5), ein 1H-LQ-Level oder eine RSI-Divergenz-Linie → "Anpinnen".
  </div>
  <div v-else class="pin-panel-list">
    <div
      v-for="row in rows"
      :key="row.entry.id"
      class="pin-panel-entry"
      @mouseenter="emit('hover', row.entry)"
      @mouseleave="emit('hover', null)"
      @click="onEntryClick($event, row.entry)"
    >
      <div class="pin-panel-identity" @click.stop>
        <CopyButton class="pin-id-copy" :aria-label="`Pin-ID ${row.entry.id} kopieren`"
          title="Pin-ID kopieren" :disabled="copyStatus?.id === row.entry.id && copyStatus.state === 'copying'"
          @click.stop="copyPinId(row.entry.id, $event)">Pin #{{ row.entry.id }}</CopyButton>
        <small v-if="copyStatus?.id === row.entry.id" role="status" aria-live="polite">
          {{ copyStatus.state === 'copied' ? 'Pin-ID kopiert.' : copyStatus.state === 'failed' ? 'Kopieren nicht möglich. ID manuell kopieren.' : 'Kopiere…' }}
        </small>
        <input v-if="copyStatus?.id === row.entry.id && copyStatus.state === 'failed'" class="pin-id-fallback"
          readonly :value="String(row.entry.id)" :aria-label="`Pin-ID ${row.entry.id} zum manuellen Kopieren`" />
        <small v-if="row.timeFromCreatedAt" title="Kein Objektzeitpunkt bekannt, der Datumsfilter nutzt das Anlegedatum.">Datum = angelegt</small>
      </div>
      <template v-if="row.entry.kind?.startsWith('simulation_')">
        <div class="pin-panel-entry-header"><Icon name="flag" /> {{ row.entry.kind === 'simulation_dr' ? 'Simulations-DR' : row.entry.kind === 'simulation_entry' ? 'Simulations-Entry' : 'Simulations-Checkpoint' }} · {{ row.entry.simulationContext?.instrument }}
          <button class="pin-panel-remove" aria-label="Simulations-Pin entfernen" @click="emit('remove',row.entry.id)"><Icon name="trash" /></button>
        </div>
        <div class="pin-panel-entry-prices">Lauf {{ row.entry.simulationRunId }} · {{ simulationPinStageLabel(row.entry.simulationContext) }} · {{ simulationPinOutcomeLabel(row.entry.simulationContext) }}<br />{{ row.entry.simulationContext?.checkpoint?.label }} · {{ row.entry.simulationContext?.snapshotAt?.berlin }}</div>
        <RouterLink v-if="row.entry.simulationContext?.chartLink" :to="row.entry.simulationContext.chartLink" @click.stop>Simulationsstand im Chart</RouterLink>
      </template>
      <template v-else-if="row.entry.kind === 'dob_trade'">
        <div class="pin-panel-entry-header">DOB-Trade {{row.entry.dobTradeContext?.direction==='long'?'Long':'Short'}} · {{row.entry.dobTradeContext?.instrument}} · Route {{row.entry.dobTradeContext?.route}}
          <button class="pin-panel-remove" aria-label="DOB-Trade-Pin entfernen" @click="emit('remove',row.entry.id)"><Icon name="trash" /></button>
        </div>
        <div class="pin-panel-entry-prices" v-if="row.entry.dobTradeContext">gepinnt in {{row.entry.dobTradeContext.run_id}} · Entry {{formatDatedTime(row.entry.dobTradeContext.entry_time)}} · {{DOB_OUTCOME_LABELS[row.entry.dobTradeContext.outcome]??row.entry.dobTradeContext.outcome}}</div>
        <RouterLink v-if="row.entry.dobTradeContext" :to="dobChartLink(row.entry.dobTradeContext)" @click.stop>Trade im Chart</RouterLink>
      </template>
      <template v-else-if="row.entry.kind === 'double_order_block'">
        <div class="pin-panel-entry-header">DOB {{row.entry.dobContext?.pair.direction==='long'?'Long':'Short'}} · {{row.entry.dobContext?.pair.instrument}}
          <button class="pin-panel-remove" aria-label="DOB-Pin entfernen" @click="emit('remove',row.entry.id)"><Icon name="trash" /></button>
        </div>
        <div class="pin-panel-entry-prices" v-if="row.entry.dobContext">
          OB1 {{formatDatedTime(row.entry.dobContext.pair.firstOrderBlock.startTime)}} · {{row.entry.dobContext.pair.firstOrderBlock.bottom}}–{{row.entry.dobContext.pair.firstOrderBlock.top}}<br>
          OB2 {{formatDatedTime(row.entry.dobContext.pair.secondOrderBlock.startTime)}} · {{row.entry.dobContext.pair.secondOrderBlock.bottom}}–{{row.entry.dobContext.pair.secondOrderBlock.top}}<br>
          Eingefrorener Stand {{formatDatedTime(row.entry.dobContext.evaluatedAt)}} · {{row.entry.dobContext.engineVersion}}
        </div>
      </template>
      <template v-else-if="row.entry.kind === 'ob_zone'">
        <div class="pin-panel-entry-header">
          <span class="trade-direction" :class="row.entry.obZone?.direction">{{ row.entry.obZone?.direction === "short" ? "Short" : "Long" }}</span>
          {{ row.entry.obZone?.timeframe }}-OB ({{ row.entry.obZone?.instrument }})
          <button class="pin-panel-remove" title="Aus Pin-Kontext entfernen" @click="emit('remove', row.entry.id)"><Icon name="trash" /></button>
        </div>
        <div v-if="row.entry.obZone" class="pin-panel-entry-prices">
          {{ fmtPrice(row.entry.obZone.bottom, pricePrecisionForInstrument(row.entry.obZone.instrument)) }}
          – {{ fmtPrice(row.entry.obZone.top, pricePrecisionForInstrument(row.entry.obZone.instrument)) }}
          ·
          {{
            // Lokale M-OBs behalten DB-Insertdefaults; diese sind kein laufender Marktstatus.
            isChartOrderBlockTimeframe(row.entry.obZone.timeframe)
              ? "Snapshot, kein Live-Status"
              : row.entry.obZone.invalidated
                ? "Invalidiert"
                : row.entry.obZone.touched
                  ? "Touched"
                  : "Aktiv"
          }}
        </div>
      </template>
      <template v-else-if="row.entry.kind === 'trade_setup'">
        <div class="pin-panel-entry-header">
          <span class="trade-direction" :class="row.entry.tradeSetup?.direction">{{ row.entry.tradeSetup?.direction === "short" ? "Short" : "Long" }}</span>
          Setup #{{ row.entry.tradeSetupId }} ({{ row.entry.tradeSetup?.instrument }})
          <button class="pin-panel-remove" title="Aus Pin-Kontext entfernen" @click="emit('remove', row.entry.id)"><Icon name="trash" /></button>
        </div>
        <div v-if="row.entry.tradeSetup" class="pin-panel-entry-prices">
          M5-OB {{ fmtPrice(row.entry.tradeSetup.obBottom, pricePrecisionForInstrument(row.entry.tradeSetup.instrument)) }}
          – {{ fmtPrice(row.entry.tradeSetup.obTop, pricePrecisionForInstrument(row.entry.tradeSetup.instrument)) }}
          <div v-if="row.entry.tradeSetup.frozenSetup">Eingefrorener Quellenstand · {{ tradeSetupSourceDetails(row.entry.tradeSetup.frozenSetup,row.entry.tradeSetup.instrument) }}</div>
        </div>
      </template>
      <template v-else-if="row.entry.kind === 'trade_confirmation'">
        <div class="pin-panel-entry-header">
          <Icon name="confirmation" /> Bestätigung #{{ row.entry.tradeConfirmationId }}
          <button class="pin-panel-remove" title="Aus Pin-Kontext entfernen" @click="emit('remove', row.entry.id)"><Icon name="trash" /></button>
        </div>
        <div v-if="row.entry.tradeConfirmation" class="pin-panel-entry-prices">
          {{ fmtPrice(row.entry.tradeConfirmation.rangeLow, 5) }} – {{ fmtPrice(row.entry.tradeConfirmation.rangeHigh, 5) }}
          · {{ row.entry.tradeConfirmation.touchedTime ? "Touched" : "Aktiv" }}
        </div>
      </template>
      <template v-else-if="row.entry.kind === 'liquidity_level'">
        <div class="pin-panel-entry-header">
          <span class="trade-direction" :class="row.entry.liquidityLevel?.direction === 'high' ? 'long' : 'short'">
            {{ row.entry.liquidityLevel?.direction === "high" ? "Hoch" : "Tief" }}
          </span>
          1H LQ-Level ({{ row.entry.liquidityLevel?.instrument }})
          <button class="pin-panel-remove" title="Aus Pin-Kontext entfernen" @click="emit('remove', row.entry.id)"><Icon name="trash" /></button>
        </div>
        <div v-if="row.entry.liquidityLevel" class="pin-panel-entry-prices">
          {{ fmtPrice(row.entry.liquidityLevel.price, pricePrecisionForInstrument(row.entry.liquidityLevel.instrument)) }}
          · {{ row.entry.liquidityLevel.touched ? "Touched" : "Aktiv" }}
        </div>
      </template>
      <template v-else-if="row.entry.kind === 'm5_liquidity_level'">
        <div class="pin-panel-entry-header">
          <span class="trade-direction" :class="row.entry.m5Liquidity?.direction === 'high' ? 'long' : 'short'">
            {{ row.entry.m5Liquidity?.direction === "high" ? "Hoch" : "Tief" }}
          </span>
          {{ row.entry.m5Liquidity?.timeframe }} LQ-Level ({{ row.entry.m5Liquidity?.instrument }})
          <button class="pin-panel-remove" title="Aus Pin-Kontext entfernen" @click="emit('remove', row.entry.id)"><Icon name="trash" /></button>
        </div>
        <div v-if="row.entry.m5Liquidity" class="pin-panel-entry-prices">
          {{ fmtPrice(row.entry.m5Liquidity.price, pricePrecisionForInstrument(row.entry.m5Liquidity.instrument)) }}
          · Snapshot, kein Live-Status
        </div>
      </template>
      <template v-else-if="row.entry.kind === 'rsi_divergence'">
        <div class="pin-panel-entry-header">
          <span class="trade-direction" :class="row.entry.rsiDivergence?.type === 'bearish' ? 'short' : 'long'">
            {{ row.entry.rsiDivergence?.type === "bearish" ? "Bearish" : "Bullish" }}
          </span>
          RSI-Divergenz ({{ row.entry.rsiDivergence?.instrument }})
          <button class="pin-panel-remove" title="Aus Pin-Kontext entfernen" @click="emit('remove', row.entry.id)"><Icon name="trash" /></button>
        </div>
        <div v-if="row.entry.rsiDivergence" class="pin-panel-entry-prices">
          {{ fmtPrice(row.entry.rsiDivergence.fromPrice, pricePrecisionForInstrument(row.entry.rsiDivergence.instrument)) }}
          → {{ fmtPrice(row.entry.rsiDivergence.toPrice, pricePrecisionForInstrument(row.entry.rsiDivergence.instrument)) }}
          · RSI {{ row.entry.rsiDivergence.fromRsi?.toFixed(1) }} → {{ row.entry.rsiDivergence.toRsi?.toFixed(1) }}
        </div>
      </template>
      <template v-else-if="row.entry.kind === 'chart_object'">
        <div class="pin-panel-entry-header">
          {{ row.entry.chartObject.timeframe }} {{ chartObjectLabel(row.entry.chartObject.type, row.entry.chartObject.snapshot, row.entry.chartObject.instrument) }}
          ({{ row.entry.chartObject.instrument }})
          <button class="pin-panel-remove" title="Aus Pin-Kontext entfernen" @click="emit('remove', row.entry.id)"><Icon name="trash" /></button>
        </div>
        <div class="pin-panel-entry-prices">Snapshot {{ row.entry.chartObject.snapshot?.algoVersion }}, kein Live-Status</div>
      </template>
      <template v-else-if="row.trade">
        <div class="pin-panel-entry-header">
          <span class="trade-direction" :class="row.trade.direction">{{ row.trade.direction === "short" ? "Short" : "Long" }}</span>
          #{{ row.trade.dealingRangeId }} ({{ row.trade.instrument }})
          <button class="pin-panel-remove" title="Aus Pin-Kontext entfernen" @click="emit('remove', row.entry.id)"><Icon name="trash" /></button>
        </div>
        <div class="pin-panel-entry-prices">
          Entry {{ row.trade.entryPrice != null ? fmtPrice(row.trade.entryPrice, pricePrecisionForInstrument(row.trade.instrument)) : "–" }}
          · Exit {{ row.trade.exitPrice != null ? fmtPrice(row.trade.exitPrice, pricePrecisionForInstrument(row.trade.instrument)) : "–" }}
          · {{ row.trade.outcome ? (OUTCOME_LABEL[row.trade.outcome] ?? row.trade.outcome) : "Offen" }}
        </div>
      </template>
      <div v-else class="pin-panel-entry-header">
        Trade #{{ row.entry.tradePositionId }} (nicht geladen)
        <button class="pin-panel-remove" title="Aus Pin-Kontext entfernen" @click="emit('remove', row.entry.id)"><Icon name="trash" /></button>
      </div>
      <PinTypeChips :model-value="row.entry.pinType" @update:model-value="type=>emit('update-type',row.entry.id,type)" />
      <textarea
        class="pin-panel-note"
        placeholder="Notiz (optional)"
        rows="2"
        :value="row.entry.note ?? ''"
        @input="onNoteInput(row.entry.id, $event.target.value)"
      />
      <div v-if="mismatchHint?.entryId === row.entry.id" class="pin-panel-mismatch-hint">{{ mismatchHint.message }}</div>
    </div>
  </div>
  </div>
</template>

<style scoped>
.pin-panel-empty {
  color: #787b86;
  font-size: 12px;
  padding: 8px 2px;
}

.pin-panel-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.pin-panel-entry {
  border: 1px solid #2a2e39;
  border-radius: 6px;
  padding: 8px;
  cursor: pointer;
}

/* Hover/Klick (Chat 2026-08-18) — leichte Aufhellung, damit erkennbar ist, dass eine Zeile
   interaktiv ist (treibt den Auswahl-Halo im Chart, siehe Dashboard.vue: onPinHover/onSelectPin). */
.pin-panel-entry:hover {
  background: #1c2030;
}

.pin-panel-mismatch-hint {
  color: #ef5350;
  font-size: 11px;
  margin-top: 4px;
}

.pin-panel-entry-header {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #d1d4dc;
  font-size: 13px;
  font-weight: 600;
}

.pin-panel-entry-prices {
  color: #787b86;
  font-size: 12px;
  margin-top: 4px;
}

.pin-panel-identity { display:flex;align-items:center;gap:6px;flex-wrap:wrap;color:#a6adbb;font-size:12px;cursor:default; }
.pin-id-fallback { width:7rem;max-width:100%;background:#131722;border:1px solid #626b7f;border-radius:4px;color:#d1d4dc;padding:4px 6px;font:inherit; }
.pin-id-fallback:focus-visible { outline:2px solid #91b8ff;outline-offset:2px; }

.pin-panel-remove {
  margin-left: auto;
  background: transparent;
  border: none;
  cursor: pointer;
  font-size: 13px;
  padding: 2px 4px;
}

.pin-panel-note {
  width: 100%;
  margin-top: 6px;
  resize: vertical;
  background: #131722;
  border: 1px solid #2a2e39;
  border-radius: 4px;
  color: #d1d4dc;
  font-size: 12px;
  padding: 5px 7px;
  font-family: inherit;
  box-sizing: border-box;
}

.trade-direction.long {
  color: #26a69a;
}
.trade-direction.short {
  color: #ef5350;
}
</style>
