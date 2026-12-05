import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative } from 'node:path';
import { expect, it } from 'vitest';

// Chart-Technik-Lib (src/chartTechnik/): jede fachliche Chart-Definition genau einmal, Konsum nur über index.ts.
// Ohne diesen Test wächst neben der Lib wieder eine Kopie heran, die für sich plausibel aussieht (Vorbild:
// runtimeCopySyncGuard, supabaseRowCapGuard). Noch nicht umgezogene Fachlogik steht unten mit Grund in der Allowlist.
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const LIB = 'src/chartTechnik';
const SCAN_DIRS = ['src', 'supabase/functions', 'scripts', 'services', 'test'];

const walk = (dir, out = []) => {
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'node_modules' && e.name !== 'fixtures') walk(p, out); }
    else if (/\.(js|ts|vue|mjs)$/.test(e.name)) out.push(p);
  }
  return out;
};
const sources = () => SCAN_DIRS.flatMap((d) => walk(join(ROOT, d)))
  .map((f) => [relative(ROOT, f).split('\\').join('/'), readFileSync(f, 'utf8')]);
const specifiers = (src) => [...src.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+|vi\.mock\(\s*)(['"])([^'"\n]+)\1/g)].map((m) => m[2]);
const libFiles = () => sources().filter(([rel]) => rel.startsWith(`${LIB}/`));

// Reine Konfiguration außerhalb der Lib, die Lib-Module lesen dürfen: Deno-ladbar, ohne Fachlogik.
const LIB_MAY_IMPORT = new Set(['src/pipConfig.js', 'src/instrumentConfig.js', 'src/timeframes.js', 'src/berlinTime.js']);

it('außerhalb der Lib wird nur über src/chartTechnik/index.ts importiert', () => {
  const wrong = [];
  for (const [rel, src] of sources()) {
    if (rel.startsWith(`${LIB}/`)) continue;
    for (const spec of specifiers(src)) {
      if (/chartTechnik\//.test(spec) && !/chartTechnik\/index\.ts$/.test(spec)) wrong.push(`${rel}: ${spec}`);
    }
    // Skripte laden Module per Vite-Pfad ('/src/…') statt per import.
    for (const m of src.matchAll(/['"]\/src\/chartTechnik\/([^'"]+)['"]/g)) if (m[1] !== 'index.ts') wrong.push(`${rel}: /src/chartTechnik/${m[1]}`);
  }
  expect(wrong).toEqual([]);
});

it('Lib-Module importieren nur Lib oder reine Konfiguration, mit expliziter Endung (Deno)', () => {
  const wrong = [];
  for (const [rel, src] of libFiles()) {
    for (const spec of specifiers(src)) {
      const target = join(rel, '..', spec).split('\\').join('/');
      if (!/\.(js|ts)$/.test(spec)) wrong.push(`${rel}: ${spec} ohne Endung`);
      if (!spec.startsWith('.') || !(target.startsWith(`${LIB}/`) || LIB_MAY_IMPORT.has(target))) wrong.push(`${rel}: ${spec}`);
    }
  }
  expect(wrong).toEqual([]);
});

it('Lib-Module bleiben rein: kein Browser, kein Supabase, kein Laufzeit-Zustand', () => {
  const forbidden = /\b(localStorage|sessionStorage|window\.(?:addEventListener|location|innerWidth|requestAnimationFrame|matchMedia)|document\.|import\.meta\.env|Deno\.|createClient|fetch\()/;
  const wrong = libFiles().filter(([, src]) => forbidden.test(src.replace(/\/\/[^\n]*/g, ''))).map(([rel]) => rel);
  expect(wrong).toEqual([]);
});

// Fachlogik mit demselben Namen wie eine Lib-Funktion, aber außerhalb definiert. Jede Zeile ist ein offener Punkt
// für Phase 3 (Zusammenführen mit Abweichungsliste); ein neuer Fund macht den Test rot.
const NAME_DUPLICATES = {};

// Dieselbe Fachfrage unter anderem Namen, mit belegt anderem Verhalten. Erst in Phase 3 zusammenführen, je Punkt mit
// Abweichungsliste und Philips Ja (Brain-Task chart-technik-lib). Die Datei muss existieren, damit die Liste
// nicht veraltet: wird eine Kopie gelöscht, fliegt ihr Eintrag hier mit raus.
const KNOWN_DUPLICATES = {
  'src/chartTechnik/structure2/pivots.js': 'Fraktal-Pivots von Struktur 2.0 neben liquidityDetection isUp/DownFractal',
  'src/chartTechnik/structure2/structure2.js': 'Struktur 2.0 neben Struktur 1.0 (marketStructureAnalysis), ersetzt sie erst nach Abnahme',
  'supabase/functions/_shared/forbiddenSession.ts': 'Session-Verbot neben sessions.js isForbiddenAt (sessions.js liest localStorage, nicht Deno-ladbar)',
  'src/sessions.js': 'isForbiddenAt, Gegenstück zu _shared/forbiddenSession.ts',
  'src/liquiditySweepReaction.js': 'Sweep-Haltecheck neben structure2 schlussZurueck',
  'supabase/functions/trading-monitor-mcp/findTargetCandidates.js': 'MCP-Fassung von src/findTargets.js, liest DB-Zeilen statt Kerzen',
};

it('keine Lib-Funktion wird außerhalb der Lib unter demselben Namen neu definiert', () => {
  const names = new Set();
  for (const [, src] of libFiles()) {
    for (const m of src.matchAll(/^export\s+(?:async\s+)?function\s+(\w+)|^export\s+const\s+(\w+)\s*=\s*(?:\(|function|\w+\s*=>)/gm)) names.add(m[1] ?? m[2]);
  }
  const found = {};
  for (const [rel, src] of sources()) {
    if (rel.startsWith(`${LIB}/`) || rel.startsWith('test/')) continue;
    for (const m of src.matchAll(/(?:^|\n)\s*(?:export\s+)?(?:async\s+)?function\s+(\w+)\s*\(|(?:^|\n)\s*(?:export\s+)?const\s+(\w+)\s*=\s*(?:\([^)]*\)|\w+)\s*=>/g)) {
      const name = m[1] ?? m[2];
      if (names.has(name)) (found[rel] ??= []).push(name);
    }
  }
  expect(found).toEqual(NAME_DUPLICATES);
});

// OB-Zustand (berührt/gebrochen) nur über die Lib (candleTouchesOrderBlock, candleInvalidatesOrderBlock, orderBlockLifecycle):
// eine selbst gebaute Kantenprüfung Kerze gegen top/bottom ließ einen gebrochenen OB wie einen Retest aussehen.
// Verbleibende Stellen mit Grund; ein neuer roher Kantenvergleich macht den Test rot.
const OB_EDGE = /\.(?:low|high)\s*[<>]=?\s*[\w.]*\b(?:top|bottom|rangeHigh|rangeLow|ob_top|ob_bottom)\b|\b(?:top|bottom|rangeHigh|rangeLow|ob_top|ob_bottom)\s*[<>]=?\s*[\w.]*\.(?:low|high)\b/g;
const OB_EDGE_ALLOWED = {
  'supabase/functions/poi-watcher/liveTouch.ts': [2, 'zoneTouchPrice wählt nur den Alarmpreis, kein Zustand'],
  'supabase/functions/trading-monitor-mcp/replayAsOf.ts': [2, 'Rückrechnung touched+invalidated mit einem Prädikat; offen bis Fachentscheid (ob-zustand-lib)'],
  'supabase/functions/trading-monitor-mcp/verifyTouched.js': [2, 'Touch ohne Bruch-Check, laut Kommentar bewusst; offen bis Fachentscheid (ob-zustand-lib)'],
};

it('kein roher OB-Kantenvergleich außerhalb der Lib', () => {
  const found = {};
  for (const [rel, src] of sources()) {
    if (rel.startsWith(`${LIB}/`) || rel.startsWith('test/')) continue;
    const hits = src.replace(/\/\/[^\n]*/g, '').match(OB_EDGE);
    if (hits) found[rel] = hits.length;
  }
  expect(found).toEqual(Object.fromEntries(Object.entries(OB_EDGE_ALLOWED).map(([rel, [n]]) => [rel, n])));
});

it('bekannte Doppel-Fachlogik existiert noch (sonst Eintrag streichen)', () => {
  expect(Object.keys(KNOWN_DUPLICATES).filter((p) => !existsSync(join(ROOT, p)))).toEqual([]);
});
