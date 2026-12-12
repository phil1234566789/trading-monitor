// Fall-Dateien der Chart-Technik-Lib (src/chartTechnik/*.cases.js): einzige Beispielquelle für Vitest
// (test/chartTechnikCases.test.js) und die Seite #/lib-dokumentation, damit beide nicht auseinanderlaufen.
const modules = import.meta.glob('./chartTechnik/*.cases.js', { eager: true });

// Stabile Fall-Kennung für Philips Kommentare (lib_case_comments): wandert nicht mit, wenn davor ein Fall eingefügt wird.
export const caseKey = (c) => `${c.fn}::${c.name}`;

export const LIB_DOCS = {};
export const LIB_CASES = [];
for (const [path, { default: file }] of Object.entries(modules)) {
  Object.assign(LIB_DOCS, file.docs);
  file.cases.forEach((c, i) => LIB_CASES.push({ ...c, id: `${c.fn}-${i}`, key: caseKey(c), file: path.slice(2) }));
}

export const TRADING_DOC_BASE = 'https://github.com/phil1234566789/trading/blob/main/';

// Ergebnis eines Falls; derselbe Aufruf für Test und Seite.
export const runCase = (c) => c.run(c.candles ?? []);

// Replay-Fall-Reihen mit eingefrorenem IST je Kerze (Debugger IST/SOLL der Seite). fns: Lib-Funktionen, die jeder Stand durchläuft;
// sie gelten in test/chartTechnikCases.test.js als abgedeckt. Vitest prüft dieselben Stände in test/structure2H4Abnahme.test.js.
export const LIB_SUITES = [{
  id: 'structure2-h4-abnahme',
  name: 'H4 Analyse: abgenommene Stände',
  description: 'Jeder 4H-Schluss im Replay mit dem von Philip abgenommenen Trend, LS, OB-Retests, POI und Targets. IST ist der eingefrorene, abgenommene Stand auf main; SOLL rechnet die Lib dieses Stands. Auf main geht nichts, solange hier etwas rot ist.',
  source: { asset: 'GBPUSD', tf: '4H' },
  fns: ['analyzeLevel', 'analyzeChain', 'phaseAt', 'strukturAnalyse', 'h4Analyse', 'lsGueltig', 'trendLiefWeiter', 'zigzag', 'h4Targets', 'poiStand', 'zoneZu'],
  // staende: IST je Kerze; kerzen(asOf): Chart-Kerzen des Stands; replayZeit(asOf): Zeit des Stands im Chart-Replay; soll(ist): { stand, primitives, abweichungen } aus der Lib dieses Stands.
  load: async () => {
    const [m, kerzenJson, standJson] = await Promise.all([import('./structure2Abnahme.js'),
      import('../test/fixtures/structure2/gbpusd-h4-abnahme-kerzen.json'), import('../test/fixtures/structure2/gbpusd-h4-abnahme-stand.json')]);
    const kerzen = m.kerzenAus(kerzenJson.default);
    return {
      staende: standJson.default.staende,
      kerzen: (asOf) => m.chartKerzen(kerzen['4h'], asOf),
      replayZeit: m.replayZeit,
      soll: (ist) => {
        const r = m.standMitZeichnung(m.kette(kerzen, ist.asOf), kerzen['4h'], ist.asOf);
        return { ...r, abweichungen: m.abweichungen(ist, r.stand, m.replay(ist.asOf)) };
      },
    };
  },
}];
