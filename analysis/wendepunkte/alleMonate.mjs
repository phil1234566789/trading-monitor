// Startet messeWenden.mjs für alle Assets × Ebenen × Monate 2026, parallel (Ebenen in der Reihenfolge der Etappen).
// Höchstens 2 parallel: mehr blockiert Philips Rechner, er kann daneben nicht arbeiten.
//   node analysis/wendepunkte/alleMonate.mjs [4H,1H,M5] [Parallelität] [messeWenden.mjs|messeTargets.mjs|verzugVoll.mjs] [range]
import { spawn } from 'node:child_process';
const tfs = (process.argv[2] ?? '4H,1H,M5').split(','), N = +(process.argv[3] ?? 2), SKRIPT = process.argv[4] ?? 'messeWenden.mjs', EXTRA = process.argv.slice(5);
const jobs = tfs.flatMap(tf => ['GBPUSD', 'EURUSD'].flatMap(inst => Array.from({ length: 12 }, (_, i) => [inst, tf, `2026-${String(i + 1).padStart(2, '0')}`])));
let next = 0;
const lauf = () => new Promise(fertig => {
  const weiter = () => {
    if (next >= jobs.length) return fertig();
    const args = jobs[next++];
    const p = spawn(process.execPath, ['--max-old-space-size=4096', `analysis/wendepunkte/${SKRIPT}`, ...args, ...EXTRA], { stdio: ['ignore', 'pipe', 'pipe'] });
    let err = '';
    p.stdout.on('data', d => process.stdout.write(d));
    p.stderr.on('data', d => { err += d; });
    p.on('close', code => { if (code) console.log('FEHLER', args.join(' '), err.slice(-500)); weiter(); });
  };
  weiter();
});
await Promise.all(Array.from({ length: N }, lauf));
console.log('fertig');
