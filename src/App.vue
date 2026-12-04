<script setup>
import { ref, computed, onMounted, onUnmounted } from "vue";
import { useRoute } from "vue-router";
import { isTradeSetup2SnapshotView } from "./tradeSetup2Snapshot.js";
import { useStatusBar } from "./composables/useStatusBar.js";
import { useHttpActivity } from "./composables/useHttpActivity.js";
import { useDrawings } from "./composables/useDrawings.js";
import HttpErrorBanners from "./components/HttpErrorBanners.vue";
import DrawingsModal from "./components/DrawingsModal.vue";
import ToggleButton from "./components/ui/ToggleButton.vue";
import ActionButton from "./components/ui/ActionButton.vue";
import Icon from "./components/ui/Icon.vue";
import { useAlgoWatcher } from "./composables/useAlgoWatcher.js";
import { useNewVersion, reloadUrl } from "./appVersion.js";
import { CHART_MODES, chartMode, chartHint } from "./chartModes.js";

const newSha = useNewVersion();
const loadNewVersion = () => window.location.assign(reloadUrl(window.location, newSha.value));
const { health: watcherHealth, tooltip: watcherTooltip } = useAlgoWatcher();
const PAGES = [
  { to: "/", label: "Dashboard", icon: "dashboard" },
  { to: "/protokoll", label: "Protokoll", icon: "protokoll" },
  { to: "/statistik", label: "Statistik", icon: "statistik" },
  { to: "/dob-statistik", label: "DOB-Statistik", icon: "dob-statistik" },
  { to: "/setup-regeln", label: "Setup-Regeln", icon: "setup-regeln" },
  { to: "/alarme", label: "Alarme", icon: "alarme" },
  { to: "/handelszeiten", label: "Handelszeiten", icon: "handelszeiten" },
  { to: "/konten", label: "Konten", icon: "konten" },
  { to: "/milky-meta-trader", label: "Milky Meta Trader", icon: "mmt" },
  { to: "/algo-watcher", label: "Algo Watcher", icon: "algo-watcher", watcher: true },
  { to: "/chart-debugger", label: "Chart-Debugger", icon: "chart-debugger" },
  { to: "/lib-dokumentation", label: "Lib-Dokumentation", icon: "lib-doku" },
];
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
    <!-- Feste Höhe, kein Umbruch: Ladeanzeige, Statuswechsel und Hinweise dürfen den Header nie
         höher machen, sonst springt alles darunter samt Chart. -->
    <header class="status-bar">
      <div class="bar-left">
        <span :class="statusDotClass"></span>
        <span class="status-text" :title="statusText">{{ statusText }}</span>
        <!-- Platz ist immer reserviert (visibility statt v-if): Philip will sehen, was lädt, auch
             wenn es nach Millisekunden wieder weg ist, ohne dass etwas verrutscht. -->
        <span class="http-activity" :class="{ idle: !isActive }" :title="activeLabels.join(', ')">
          <span class="http-spinner"></span>
          <span class="http-activity-text">{{ activeLabels.join(", ") }}</span>
        </span>
      </div>
      <span v-if="newSha" class="new-version">
        Neue Version
        <ActionButton class="new-version-btn" @click="loadNewVersion">Neu laden</ActionButton>
      </span>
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
            <Icon :name="mode.icon" />{{ mode.label }}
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
            <Icon name="drawings" />Zeichnungen
          </ToggleButton>
          <ToggleButton variant="bordered" class="drawings-caret-btn" title="Zeichnungen importieren/bearbeiten" @click="showDrawingsModal = true">
            <Icon name="settings" />
          </ToggleButton>
        </div>
      </div>
    </header>
    <div class="app-body">
      <nav class="page-nav" aria-label="Seiten">
        <!-- exact-active-class statt active-class: "/" ist Praefix jeder Route, mit dem
             normalen (nicht-exakten) active-Matching waere "Dashboard" immer aktiv. -->
        <RouterLink v-for="page in PAGES" :key="page.to" :to="page.to" exact-active-class="active" :aria-label="page.watcher ? `${page.label}: ${watcherHealth.label}` : page.label">
          <Icon :name="page.icon" :size="18" />
          <span v-if="page.watcher" class="watcher-dot" :class="[watcherHealth.state, { pulse: watcherHealth.pulse }]" aria-hidden="true"></span>
          <!-- Eigener Tooltip statt title: der native erscheint erst nach rund einer Sekunde. -->
          <span class="nav-tip" aria-hidden="true">{{ page.watcher ? `${page.label} · ${watcherTooltip}` : page.label }}</span>
        </RouterLink>
      </nav>
      <main class="app-main">
        <HttpErrorBanners />
        <DrawingsModal v-if="showDrawingsModal" @close="showDrawingsModal = false" />
        <RouterView />
      </main>
    </div>
  </div>
</template>

<style scoped>
.app-shell {
  display: flex;
  flex-direction: column;
  /* min-height statt height: Chart + Trades-Panel dürfen die Seite länger als den Viewport
     machen und scrollen, statt sich die Viewport-Höhe zu teilen (siehe PriceChart.vue). */
  min-height: 100vh;
}

.status-bar {
  flex: none;
  height: 44px;
  box-sizing: border-box;
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 12px;
  padding: 0 12px;
  background: #1e222d;
  border-bottom: 1px solid #2a2e39;
  font-size: 13px;
  white-space: nowrap;
  overflow: hidden;
}

.bar-left {
  flex: none;
  display: flex;
  align-items: center;
  gap: 8px;
}

.status-dot {
  flex: none;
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

/* Feste Breite für den längsten festen Text ("Gespeicherter Stand"): "Live" und
   "Verbindung tot" schieben sonst die Ladeanzeige daneben hin und her. */
.status-text {
  width: 140px;
  overflow: hidden;
  text-overflow: ellipsis;
}

.http-activity {
  width: 280px;
  display: flex;
  align-items: center;
  gap: 6px;
  color: #787b86;
}

.http-activity.idle {
  visibility: hidden;
}

.http-activity-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.http-spinner {
  flex: none;
  width: 10px;
  height: 10px;
  box-sizing: border-box;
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

.new-version {
  flex: none;
  display: flex;
  align-items: center;
  gap: 6px;
  color: #7ea6ff;
}

.new-version-btn {
  padding: 2px 8px;
  font-size: 12px;
}

.bar-right {
  min-width: 0;
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.last-update {
  flex: none;
  color: #787b86;
  font-variant-numeric: tabular-nums;
}

/* Amber: ein aktiver Klick-Modus ändert, was ein Chart-Klick tut, und soll deshalb auffallen
   statt wie ein normaler Anzeige-Toggle auszusehen. */
.chart-hint {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 12px;
  color: rgba(255, 179, 0, 0.9);
}

.mode-switcher {
  flex: none;
  display: flex;
  gap: 4px;
  border: 1px solid transparent;
  border-radius: 6px;
  padding: 2px;
}

.mode-switcher button,
.toggle-group button {
  display: inline-flex;
  align-items: center;
  gap: 5px;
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
  flex: none;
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

.app-body {
  flex: 1;
  display: flex;
  align-items: flex-start;
}

.page-nav {
  flex: none;
  position: sticky;
  top: 0;
  z-index: 30;
  box-sizing: border-box;
  height: calc(100vh - 44px);
  width: 48px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 8px 0;
  background: #1e222d;
  border-right: 1px solid #2a2e39;
}

.page-nav a {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  color: #787b86;
  border-radius: 6px;
}

.page-nav a:hover {
  background: #2a2e39;
  color: #d1d4dc;
}

.page-nav a.active {
  background: #2962ff;
  color: #fff;
}

.page-nav a:focus-visible {
  outline: 2px solid #91b8ff;
  outline-offset: 2px;
}

.nav-tip {
  position: absolute;
  left: calc(100% + 10px);
  top: 50%;
  transform: translateY(-50%);
  padding: 4px 8px;
  border: 1px solid #2a2e39;
  border-radius: 4px;
  background: #131722;
  color: #d1d4dc;
  font-size: 12px;
  width: max-content;
  max-width: 360px;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.08s ease;
}

.page-nav a:hover .nav-tip,
.page-nav a:focus-visible .nav-tip {
  opacity: 1;
}

/* Watcher-Status als Badge oben rechts am Icon, Farben wie bisher am Nav-Eintrag. */
.watcher-dot { position: absolute; top: 4px; right: 4px; width: 8px; height: 8px; border-radius: 50%; border: 1.5px solid #1e222d; background: #787b86; }
.watcher-dot.live { background: #26a69a; } .watcher-dot.waiting, .watcher-dot.warning { background: #ffb300; } .watcher-dot.error { background: #ef5350; }
.watcher-dot.pulse { animation: watcher-pulse 1.4s ease-in-out infinite; }
@keyframes watcher-pulse { 50% { box-shadow: 0 0 0 4px rgba(38, 166, 154, .25); } }
@media (prefers-reduced-motion: reduce) { .watcher-dot.pulse { animation: none; } }

.app-main {
  flex: 1;
  min-width: 0;
}
</style>
