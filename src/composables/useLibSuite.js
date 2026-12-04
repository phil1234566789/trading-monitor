import { markRaw, reactive } from 'vue';

// Rechnet alle Stände einer Fall-Reihe (src/libDocsCases.js LIB_SUITES) einmal je Seitenaufruf durch. Ein Stand kostet rund 0,1 s,
// deshalb einzeln mit Pause dazwischen, damit die Seite bedienbar bleibt. diffs: asOf → Abweichungszeilen, nur abweichende Stände.
const runs = new Map();
export function libSuiteRun(suite) {
  if (runs.has(suite.id)) return runs.get(suite.id);
  const run = reactive({ daten: null, done: 0, diffs: {}, error: null });
  runs.set(suite.id, run);
  (async () => {
    try {
      const daten = markRaw(await suite.load());
      run.daten = daten;
      for (const soll of daten.staende) {
        await new Promise((resolve) => setTimeout(resolve));
        const { abweichungen } = daten.ist(soll);
        if (abweichungen.length) run.diffs[soll.asOf] = abweichungen;
        run.done++;
      }
    } catch (e) {
      run.error = e.message;
    }
  })();
  return run;
}

export const suiteFertig = (run) => run.daten != null && run.done === run.daten.staende.length;
