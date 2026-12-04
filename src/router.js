import { createRouter, createWebHashHistory } from "vue-router";
import {installRouteRecovery} from './routeRecovery.js';

// Hash-History (statt History-API), da das geplante GitHub-Pages-Deployment keine
// serverseitigen Rewrites fuer beliebige SPA-Routen unterstuetzt.
export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: "/", name: "dashboard", component: () => import("./views/Dashboard.vue") },
    { path: "/protokoll", name: "protokoll", component: () => import("./views/Protokoll.vue") },
    { path: "/dob-statistik", name: "dob-statistik", component: () => import("./views/DobStatistik.vue") },
    { path: "/alarme", name: "alarme", component: () => import("./views/Alarme.vue") },
    { path: "/handelszeiten", name: "handelszeiten", component: () => import("./views/Handelszeiten.vue") },
    { path: "/konten", name: "konten", component: () => import("./views/Konten.vue") },
    { path: "/milky-meta-trader", name: "milky-meta-trader", component: () => import("./views/MilkyMetaTrader.vue") },
    { path: "/chart-debugger", name: "chart-debugger", component: () => import("./views/ChartDebugger.vue") },
    { path: "/lib-dokumentation", name: "lib-dokumentation", component: () => import("./views/LibDokumentation.vue") },
    // Alte Adresse aus Status-Quo- und docs/ob-reaction-Links; Query (?fall=) bleibt erhalten.
    { path: "/ob-reaktion", redirect: to => ({path: "/chart-debugger", query: to.query}) },
  ],
});
installRouteRecovery(router);
