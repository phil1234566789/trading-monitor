<script setup>
import { ref, computed, onMounted, onUnmounted } from "vue";
import { useRoute } from "vue-router";
import { isTradeSetup2SnapshotView } from "./tradeSetup2Snapshot.js";
import { useStatusBar } from "./composables/useStatusBar.js";
import { useHttpActivity } from "./composables/useHttpActivity.js";
import { useDrawings } from "./composables/useDrawings.js";
import { useAlgoWatcher } from "./composables/useAlgoWatcher.js";
import HttpErrorBanners from "./components/HttpErrorBanners.vue";
import DrawingsModal from "./components/DrawingsModal.vue";
import ToggleButton from "./components/ui/ToggleButton.vue";
import ActionButton from "./components/ui/ActionButton.vue";
import { useNewVersion, reloadUrl } from "./appVersion.js";
import { CHART_MODES, chartMode, chartHint } from "./chartModes.js";

const newSha = useNewVersion();
const loadNewVersion = () => window.location.assign(reloadUrl(window.location, newSha.value));
const { health: watcherHealth, tooltip: watcherTooltip } = useAlgoWatcher();
const showDrawingsModal = ref(false);
// Persistiert in Supabase (siehe useDrawings.js/drawingsStore.js) — hier nur der
// Sichtbarkeits-Toggle nötig, die Liste selbst verwaltet DrawingsModal.vue direkt über
// dieselbe Composable.
const { visible: drawingsVisible } = useDrawings({load:false});

const FRESH_MS = 30_000;
const route = useRoute();
const statisticsView=computed(()=>['/statistik','/dob-statistik'].includes(route.path));
const snapshotView = computed(() => route.path === '/' && isTradeSetup2SnapshotView({
  tradeSetup2RunId: route.query.run, selectedTradeSetup2Id: route.query.setup2,
}));

const { lastSuccessAt, pageStatuses } = useStatusBar();
const pageStatus=computed(()=>pageStatuses.get(route.path));
const { activeLabels, isActive } = useHttpActivity();
const now = ref(Date.now());

let timer = null;
onMounted(() => {
  timer = setInterval(() => {
    now.value = Date.now();
  }, 1000);
});
onUnmounted(() => clearInterval(timer));

const isFresh = computed(() => lastSuccessAt.value != null && now.value - lastSuccessAt.value < FRESH_MS);
const statusDotClass = computed(() => pageStatus.value ? `status-dot ${pageStatus.value.state}` : (snapshotView.value || statisticsView.value || lastSuccessAt.value == null ? "status-dot" : `status-dot ${isFresh.value ? "ok" : "dead"}`));
const statusText = computed(() => {
  if(pageStatus.value)return pageStatus.value.label;
  // Gespeicherte Entries pollen absichtlich nicht; eine Pause ist kein Verbindungsfehler.
  if (snapshotView.value) return "Gespeicherter Stand";
  if (statisticsView.value) return "Statistik";
  if (lastSuccessAt.value == null) return "Verbinde...";
  return isFresh.value ? "Live" : "Verbindung tot";
});
// Was der nächste Chart-Klick tut: der Hinweis des laufenden Modus, überschrieben von einem
// scharf gemachten Klick aus dem Dashboard (Target/Bestätigung/… an einem bestimmten Trade).
const activeHint = computed(() => chartHint.value ?? CHART_MODES.find((m) => m.id === chartMode.value)?.hint ?? null);
const lastUpdateText = computed(() =>
  pageStatus.value ? (pageStatus.value.updatedAt ? `Brokerstand: ${new Date(pageStatus.value.updatedAt).toLocaleTimeString('de-DE',{timeZone:'Europe/Berlin'})}` : '') : statisticsView.value || lastSuccessAt.value == null ? "" : `Letztes Update: ${new Date(lastSuccessAt.value).toLocaleTimeString("de-DE")}`,
);
</script>

<template>
  <div class="app-shell">
    <header class="status-bar">
      <nav class="page-nav">
        <!-- exact-active-class statt active-class: "/" ist Praefix jeder Route, mit dem
             normalen (nicht-exakten) active-Matching waere "Dashboard" immer aktiv. -->
        <RouterLink to="/" exact-active-class="active">Dashboard</RouterLink>
        <RouterLink to="/protokoll" exact-active-class="active">Protokoll</RouterLink>
        <RouterLink to="/statistik" exact-active-class="active">Statistik</RouterLink>
        <RouterLink to="/dob-statistik" exact-active-class="active">DOB-Statistik</RouterLink>
        <RouterLink to="/setup-regeln" exact-active-class="active">Setup-Regeln</RouterLink>
        <RouterLink to="/alarme" exact-active-class="active">Alarme</RouterLink>
        <RouterLink to="/handelszeiten" exact-active-class="active">Handelszeiten</RouterLink>
        <RouterLink to="/konten" exact-active-class="active">Konten</RouterLink>
        <RouterLink to="/milky-meta-trader" exact-active-class="active">MMT</RouterLink>
        <RouterLink to="/algo-watcher" exact-active-class="active" :title="watcherTooltip"><span class="watcher-dot" :class="[watcherHealth.state, { pulse: watcherHealth.pulse }]" aria-hidden="true"></span>Algo Watcher <span class="sr-only">{{ watcherHealth.label }}</span></RouterLink>
        <RouterLink to="/chart-debugger" exact-active-class="active">Chart-Debugger</RouterLink>
        <RouterLink to="/lib-dokumentation" exact-active-class="active">Lib-Dokumentation</RouterLink>
      </nav>
      <!-- Verbindungsstatus mittig: page-nav und bar-right teilen sich den Rest je zur Hälfte
           (beide flex:1), damit die Mitte wirklich die Mitte ist und nicht bloß der Rest. -->
      <div class="bar-center">
        <span :class="statusDotClass"></span>
        <span>{{ statusText }}</span>
        <span v-if="isActive" class="http-activity" :title="activeLabels.join(', ')">
          <span class="http-spinner"></span>
          {{ activeLabels.join(", ") }}
        </span>
        <span v-if="newSha" class="new-version">
          Neue Version
          <ActionButton class="new-version-btn" @click="loadNewVersion">Neu laden</ActionButton>
        </span>
      </div>
      <div class="bar-right">
        <span class="last-update">{{ lastUpdateText }}</span>
        <span v-if="activeHint" class="chart-hint" :title="activeHint">{{ activeHint }}</span>
        <div class="mode-switcher" :class="{ armed: chartMode !== 'navigate' }">
          <ToggleButton
            v-for="mode in CHART_MODES"
            :key="mode.id"
            variant="bordered"
            :class="{ active: chartMode === mode.id }"
            :title="mode.title"
            @click="chartMode = mode.id"
          >
            {{ mode.label }}
          </ToggleButton>
        </div>
        <div class="toggle-group">
          <ToggleButton
            variant="bordered"
            class="drawings-btn"
            :class="{ active: drawingsVisible }"
            title="Zeichnungen im Chart an/aus"
            @click="drawingsVisible = !drawingsVisible"
          >
            🖍 Zeichnungen
          </ToggleButton>
          <ToggleButton variant="bordered" class="drawings-caret-btn" title="Zeichnungen importieren/bearbeiten" @click="showDrawingsModal = true">
            ⚙
          </ToggleButton>
        </div>
      </div>
    </header>
    <HttpErrorBanners />
    <DrawingsModal v-if="showDrawingsModal" @close="showDrawingsModal = false" />
    <RouterView />
  </div>
</template>

<style scoped>
.app-shell {
  display: flex;
  flex-direction: column;
  /* min-height statt height (Chat 2026-07-30, Bug-Report Philip: "je mehr Trades in der Liste,
     desto kleiner wird der Chart") — der Chart teilte sich mit dem Trades-Panel die exakt
     Viewport-hohe (100vh), nie scrollende Seite, siehe PriceChart.vue: .chart-wrapper hat jetzt
     eine eigene, feste Höhe statt flex:1. min-height lässt die Seite trotzdem wachsen und
     scrollen, sobald Chart + Trades-Panel zusammen mehr Platz brauchen als der Viewport hergibt —
     genau das wollte Philip ("die ganze Seite einfach nach unten hin scrollable machen"). */
  min-height: 100vh;
}

.status-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  background: #1e222d;
  border-bottom: 1px solid #2a2e39;
  font-size: 13px;
}

.status-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #787b86;
  transition: background-color 0.2s ease;
}

.status-dot.ok {
  background: #26a69a;
}

.status-dot.dead {
  background: #ef5350;
}

.bar-center {
  display: flex;
  align-items: center;
  gap: 8px;
}

.bar-right {
  min-width:0;
  flex: 1;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.new-version {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #7ea6ff;
}

.new-version-btn {
  padding: 2px 8px;
  font-size: 12px;
}

.last-update {
  color: #787b86;
}

/* Amber wie bisher im Chart-Toolbar-Rahmen: ein aktiver Klick-Modus ändert, was ein Chart-Klick
   tut, und soll deshalb auffallen statt wie ein normaler Anzeige-Toggle auszusehen. */
.chart-hint {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  color: rgba(255, 179, 0, 0.9);
}

.mode-switcher {
  flex: 0 1 auto;
  flex-wrap:wrap;
  display: flex;
  gap: 4px;
  border: 1px solid transparent;
  border-radius: 6px;
  padding: 2px;
}

.mode-switcher.armed {
  border-color: rgba(255, 179, 0, 0.6);
}

.mode-switcher.armed button.active {
  background: rgba(255, 179, 0, 0.9);
  border-color: rgba(255, 179, 0, 0.9);
  color: #131722;
}

.toggle-group {
  display: flex;
}

/* Die beiden bilden optisch EINEN Schalter (an/aus + Zahnrad), deshalb nur außen gerundet und
   ohne Trennkante in der Mitte. */
.bar-right .toggle-group .drawings-btn {
  border-radius: 4px 0 0 4px;
  border-right: none;
}

.bar-right .toggle-group .drawings-caret-btn {
  border-radius: 0 4px 4px 0;
}

.http-activity {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #787b86;
  max-width: 40vw;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.http-spinner {
  flex: none;
  width: 10px;
  height: 10px;
  border: 2px solid rgba(120, 123, 134, 0.35);
  border-top-color: #787b86;
  border-radius: 50%;
  animation: http-spin 0.8s linear infinite;
}

@keyframes http-spin {
  to {
    transform: rotate(360deg);
  }
}

.page-nav {
  flex: 1;
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.page-nav a {
  color: #787b86;
  text-decoration: none;
  padding: 4px 10px;
  border-radius: 4px;
  font-size: 13px;
}

.page-nav a:hover {
  background: #2a2e39;
  color: #d1d4dc;
}

.page-nav a.active {
  background: #2962ff;
  color: #fff;
}
.watcher-dot { display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-right: 6px; background: #787b86; }
.watcher-dot.live { background: #26a69a; } .watcher-dot.waiting, .watcher-dot.warning { background: #ffb300; } .watcher-dot.error { background: #ef5350; }
.watcher-dot.pulse { animation: watcher-pulse 1.4s ease-in-out infinite; }
@keyframes watcher-pulse { 50% { box-shadow: 0 0 0 5px rgba(38, 166, 154, .25); } }
@media (prefers-reduced-motion: reduce) { .watcher-dot.pulse { animation: none; } }
.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap; border: 0; }
</style>
