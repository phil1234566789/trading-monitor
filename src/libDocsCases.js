// Fall-Dateien der Chart-Technik-Lib (src/chartTechnik/*.cases.js): einzige Beispielquelle für Vitest
// (test/chartTechnikCases.test.js) und die Seite #/lib-dokumentation, damit beide nicht auseinanderlaufen.
const modules = import.meta.glob('./chartTechnik/*.cases.js', { eager: true });

export const LIB_DOCS = {};
export const LIB_CASES = [];
for (const [path, { default: file }] of Object.entries(modules)) {
  Object.assign(LIB_DOCS, file.docs);
  file.cases.forEach((c, i) => LIB_CASES.push({ ...c, id: `${c.fn}-${i}`, file: path.slice(2) }));
}

export const TRADING_DOC_BASE = 'https://github.com/phil1234566789/trading/blob/main/';

// Ergebnis eines Falls; derselbe Aufruf für Test und Seite.
export const runCase = (c) => c.run(c.candles ?? []);
