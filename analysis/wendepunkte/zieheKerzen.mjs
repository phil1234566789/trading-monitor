// Holt die Archivkerzen (forex_candles, dieselbe Tabelle wie der Chart) nach local-data/wendepunkte/.
// Rohdaten bleiben lokal (gitignore); reproduzierbar ist das Skript.  node analysis/wendepunkte/zieheKerzen.mjs
import fs from 'node:fs';
import path from 'node:path';

// .env liegt im Haupt-Checkout, nicht im Worktree: aufwärts suchen.
function env() {
  for (let d = process.cwd(); ; d = path.dirname(d)) {
    const f = path.join(d, '.env');
    if (fs.existsSync(f)) return Object.fromEntries([...fs.readFileSync(f, 'utf8').matchAll(/^([A-Z_]+)=(.*)$/gm)].map(m => [m[1], m[2].trim()]));
    if (path.dirname(d) === d) throw new Error('.env nicht gefunden');
  }
}
const E = env(), BASE = `${E.VITE_SUPABASE_URL}/rest/v1/forex_candles`, KEY = E.VITE_SUPABASE_ANON_KEY;
// 4H/1H mit Vorlauf wie das Chart-Pane (PANE_LOAD), M5 ab November für die 1H-Kind-Phase im Januar.
const PLAN = [['4h', '2025-06-01'], ['1h', '2025-06-01'], ['15m', '2025-12-01'], ['5m', '2025-11-01']];
const OUT = 'local-data/wendepunkte';
fs.mkdirSync(OUT, { recursive: true });

for (const inst of ['GBPUSD', 'EURUSD']) for (const [bar, von] of PLAN) {
  const rows = [];
  // Row-Cap ~1000 (CLAUDE.md): Cursor an der zuletzt gelieferten Zeit weiterschieben, fertig erst bei leerer Seite.
  let cursor = von, op = 'gte';
  for (;;) {
    const url = `${BASE}?select=time,open,high,low,close&instrument=eq.${inst}&bar=eq.${bar}&time=${op}.${cursor}&order=time.asc&limit=1000`;
    const res = await fetch(url, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } });
    if (!res.ok) throw new Error(`${inst} ${bar}: ${res.status} ${await res.text()}`);
    const teil = await res.json();
    if (!teil.length) break;
    rows.push(...teil);
    cursor = encodeURIComponent(teil.at(-1).time); op = 'gt';
  }
  const kerzen = rows.map(r => [Date.parse(r.time) / 1000, r.open, r.high, r.low, r.close]);
  fs.writeFileSync(`${OUT}/${inst}-${bar}.json`, JSON.stringify(kerzen));
  console.log(inst, bar, kerzen.length);
}
