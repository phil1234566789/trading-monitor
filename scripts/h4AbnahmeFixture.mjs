// Erzeugt die eingefrorenen Stände für test/structure2H4Abnahme.test.js aus den eingecheckten Kerzen. Gelaufen auf 1ce118c2
// (von Philip am 02.12.2026 abgenommen) 44a826f2, 92bd1489, 7fd09a43 und abde05c3 (alle ausgeliefert, am Chart von ihm noch nicht geprüft). Überschreibt nie: neuer Stand nur mit seinem ausdrücklichen Ja, dann die Datei vorher selbst löschen.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

// Feste Dummy-Werte wie in vite.config (test.env): chartColors.js darf hier nie mit der echten Datenbank sprechen.
process.env.VITE_SUPABASE_URL = 'http://127.0.0.1:9';
process.env.VITE_SUPABASE_ANON_KEY = 'test';
const root = fileURLToPath(new URL('..', import.meta.url)).replace(/[\\/]$/, '');
const server = await createServer({ root, server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' });
try {
  const { ladeKerzen, zeitpunkte, kette, stand, STAND_DATEI } = await server.ssrLoadModule('/test/h4AbnahmeStand.js');
  if (fs.existsSync(STAND_DATEI)) throw new Error(`${fileURLToPath(STAND_DATEI)} existiert schon, abgenommener Stand wird nicht überschrieben`);
  const kerzen = ladeKerzen();
  const staende = zeitpunkte(kerzen).map(t => stand(kette(kerzen, t), kerzen['4h'], t));
  const kopf = { instrument: 'GBPUSD', abgenommen: '1ce118c2, Philip, 02.12.2026', ungeprueft: 'Abweichungen aus 44a826f2, 92bd1489, 7fd09a43, abde05c3, 266f55df, d3a24fa5, f0629aef, 64e669d4, b3b45f03, e9035773 und c2ce622c, siehe Kopf von test/structure2H4Abnahme.test.js', commit: execFileSync('git', ['log', '-1', '--format=%h', '--', 'src']).toString().trim(),
    zeitraum: 'GBP 4H, jeder 4H-Schluss ab 05.01.2026 23:00 bis einschließlich 09.02.2026 (Berlin)', erzeugt: 'node scripts/h4AbnahmeFixture.mjs' };
  fs.writeFileSync(STAND_DATEI, `${JSON.stringify(kopf).slice(0, -1)},"staende":[\n${staende.map(s => JSON.stringify(s)).join(',\n')}\n]}\n`);
  console.log(staende.length, 'Stände geschrieben');
} finally {
  await server.close();
}
