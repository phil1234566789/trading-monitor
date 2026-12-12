// Beispiel-Galerie Break & Retest (CLAUDE.md › Neue Lib-Erkennung): 20 positive + 10 negative Fälle aus echten M5-Kerzen,
// je eine Mini-Grafik und ein Chart-Link mit eingeschaltetem Indikator. Philips Urteile („#7 stimmt nicht, weil …“) werden Spec-Tests.
// node scripts/breakRetestGallery.mjs [--refresh] → .debug/break-retest/galerie.html (Kerzen-Cache daneben).
import fs from 'node:fs';
import path from 'node:path';
import { createServer } from 'vite';
import { breakRetests, BR_RETEST_TOLERANZ_PIPS } from '../src/chartTechnik/index.ts';
import { DOB_SITE_URL } from '../src/dobAlarm.js';

const root = path.resolve(import.meta.dirname, '..'), out = path.join(root, '.debug', 'break-retest');
const SYMS = ['GBPUSD', 'EURUSD', 'XAUUSD'], SEC = 300, VON = Date.parse('2026-11-16T00:00:00+01:00') / 1000;
fs.mkdirSync(out, { recursive: true });

let envDir = root;
while (!fs.existsSync(path.join(envDir, '.env')) && path.dirname(envDir) !== envDir) envDir = path.dirname(envDir);
const kerzen = {};
const fehlt = SYMS.filter(s => process.argv.includes('--refresh') || !fs.existsSync(path.join(out, `${s}-5m.json`)));
if (fehlt.length) {
  const server = await createServer({ root, envDir, server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' });
  const { fetchInitialCandles } = await server.ssrLoadModule('/src/forexCandles.js');
  for (const s of fehlt) {
    const rows = await fetchInitialCandles(s, '5m', Math.ceil((Date.now() / 1000 - VON) / SEC) + 600, Date.now());
    fs.writeFileSync(path.join(out, `${s}-5m.json`), JSON.stringify(rows.map(({ time, open, high, low, close }) => ({ time, open, high, low, close }))));
  }
  await server.close();
}
for (const s of SYMS) kerzen[s] = JSON.parse(fs.readFileSync(path.join(out, `${s}-5m.json`)));

const berlin = t => new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(t * 1000);
const stunde = t => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', hour: '2-digit', hourCycle: 'h23' }).format(t * 1000));
const pip = s => (s === 'XAUUSD' ? 0.1 : 0.0001); // Anzeige: XAU in 10 Cent, wie Philip Gold-Pips liest
const preis = (s, p) => p.toFixed(s === 'XAUUSD' ? 2 : 5);
const idx = (c, t) => c.findIndex(k => k.time === t);

// Gleichmäßig über die Kandidaten verteilt (nicht die ersten n), damit die Galerie mehrere Tage und Lagen zeigt.
const verteilt = (liste, n) => (liste.length <= n ? liste : Array.from({ length: n }, (_, i) => liste[Math.floor((i + 0.5) * liste.length / n)]));
const imHandel = x => x.break.zeit >= VON && stunde(x.break.zeit) >= 8 && stunde(x.break.zeit) <= 21;

const pos = [], neg = [];
SYMS.forEach((s, si) => {
  const c = kerzen[s];
  const alle = breakRetests(c, { sec: SEC, instrument: s, mitVerworfenen: true }).filter(imHandel).map(x => ({ ...x, s }));
  pos.push(...verteilt(alle.filter(x => x.status === 'gehalten' || x.status === 'laeuft'), si < 2 ? 7 : 6));
  // Negativ = Fast-Treffer: knapp verfehlter Retest, Bruch nach einem Lauf vom Level weg zurückgeschlossen, Retest nicht gehalten.
  const weg = x => { const a = idx(c, x.break.zeit), b = idx(c, x.ende); return b - a >= 6; };
  neg.push(...verteilt(alle.filter(x => x.grund === 'retest_knapp_verfehlt'), 1),
    ...verteilt(alle.filter(x => x.grund === 'schluss_zurueck' && weg(x)), si === 0 ? 2 : 1),
    ...verteilt(alle.filter(x => x.status === 'nicht_gehalten'), 1));
});
const GRUND = { retest_knapp_verfehlt: 'Retest knapp verfehlt', schluss_zurueck: 'Schluss zurück durchs Level vor einem Retest', nicht_gehalten: 'Retest nicht gehalten (Schluss zurück vor dem Target)' };
const STATUS = { gehalten: 'gehalten bis Target', laeuft: 'läuft' };

function svg(x) {
  const c = kerzen[x.s], rt = x.retest ?? x.kandidat;
  const a = Math.max(0, Math.min(idx(c, x.level.zeit), idx(c, x.break.zeit) - 40) - 6);
  const endZeit = x.ende ?? rt?.zeit ?? x.break.zeit;
  const b = Math.min(c.length - 1, Math.max(idx(c, endZeit), idx(c, rt?.zeit ?? x.break.zeit)) + 12);
  const k = c.slice(Math.max(a, b - 180), b + 1), W = 900, H = 260, bw = W / k.length;
  const preise = [...k.flatMap(q => [q.high, q.low]), x.level.preis, ...(x.target ? [x.target.preis] : [])];
  const hi = Math.max(...preise), lo = Math.min(...preise), y = p => 8 + (hi - p) / (hi - lo || 1) * (H - 16);
  const xi = t => (k.findIndex(q => q.time === t) + 0.5) * bw;
  const xs = t => (t < k[0].time ? 0 : xi(t));
  const farbe = x.richtung === 'short' ? '#ec407a' : '#66bb6a';
  let s = k.map((q, i) => { const up = q.close >= q.open, f = up ? '#26a69a' : '#ef5350', cx = (i + 0.5) * bw;
    return `<line x1="${cx}" x2="${cx}" y1="${y(q.high)}" y2="${y(q.low)}" stroke="${f}"/><rect x="${cx - bw * 0.35}" width="${bw * 0.7}" y="${Math.min(y(q.open), y(q.close))}" height="${Math.max(1, Math.abs(y(q.open) - y(q.close)))}" fill="${f}"/>`; }).join('');
  s += `<line x1="${xs(x.level.zeit)}" x2="${x.ende ? xi(x.ende) : W}" y1="${y(x.level.preis)}" y2="${y(x.level.preis)}" stroke="${farbe}" stroke-width="1.5"/>`;
  if (x.target) s += `<line x1="${xi(x.retest.zeit)}" x2="${x.ende ? xi(x.ende) : W}" y1="${y(x.target.preis)}" y2="${y(x.target.preis)}" stroke="#ffb300" stroke-dasharray="5 4"/>`;
  const mark = (t, text, oben) => { const q = k.find(v => v.time === t); if (!q) return '';
    const yy = oben ? y(q.high) - 10 : y(q.low) + 16; return `<text x="${xi(t)}" y="${yy}" fill="${farbe}" font-size="12" text-anchor="middle">${text}</text>`; };
  const oben = x.richtung === 'short';
  s += mark(x.break.zeit, '▼ Break'.replace('▼', oben ? '▼' : '▲'), oben);
  if (rt) s += mark(rt.zeit, x.retest ? '● Retest' : '○ knapp', oben);
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${s}</svg>`;
}

const replay = x => (x.retest ? x.retest.knownAt : x.kandidat ? x.kandidat.knownAt : x.ende) + 6 * SEC;
const link = x => `${DOB_SITE_URL}#/?instrument=${x.s}&bar=5m&replay=${replay(x)}&br=1`;
const karte = (x, nr, negativ) => {
  const rt = x.retest ?? x.kandidat, dist = x.fehltPreis != null ? ` · fehlt ${(x.fehltPreis / pip(x.s)).toFixed(1)} Pip` : '';
  const urteil = negativ ? GRUND[x.grund ?? x.status] + dist : STATUS[x.status];
  const zeilen = [['Level', `${x.level.typ === 'low' ? 'Tief' : 'Hoch'} ${berlin(x.level.zeit)} · ${preis(x.s, x.level.preis)}`],
    ['Break', `${berlin(x.break.zeit)} · Schluss ${preis(x.s, x.break.close)}`],
    ...(rt ? [[x.retest ? 'Retest' : 'Kandidat', `${berlin(rt.zeit)} · Docht ${preis(x.s, rt.preis)}`]] : []),
    ...(x.target ? [['Target', `${berlin(x.target.zeit)} · ${preis(x.s, x.target.preis)}`]] : []),
    ...(x.ende ? [['Entschieden', berlin(x.ende)]] : [])];
  return `<article id="b${nr}" class="${negativ ? 'neg' : 'pos'}"><header><b>#${nr}</b> ${x.s.slice(0, 3)} ${x.richtung === 'short' ? 'Short' : 'Long'} · ${berlin(x.break.zeit).slice(0, 6)}
    <span class="tag">${urteil}</span></header>${svg(x)}<dl>${zeilen.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
    <a href="${link(x)}">Im Chart öffnen (Replay ${berlin(replay(x))}, Indikator an)</a></article>`;
};
const karten = [...pos.map((x, i) => karte(x, i + 1, false)), ...neg.map((x, i) => karte(x, pos.length + i + 1, true))];

const html = `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Break &amp; Retest Beispiele</title>
<meta name="claude:search" content="Galerie mit dreißig nummerierten Break-and-Retest-Beispielen aus echten M5-Kerzen. Jede Karte zeigt eine kleine Kerzengrafik mit Level, Break, Retest und Target, die Zeiten und einen Chart-Link. Durchblättern per Pfeiltasten, positive und negative Fälle getrennt.">
<style>
:root{color-scheme:dark;--bg:#10191e;--ink:#e8eef1;--mut:#8aa1ad;--card:#16232a;--pos:#66bb6a;--neg:#ec407a}
*{box-sizing:border-box;min-width:0}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 Inter,system-ui,sans-serif}
main{max-width:1000px;margin:auto;padding:16px}h1{font-size:34px;line-height:1.1;margin:8px 0}p{color:var(--mut);max-width:70ch}
article{background:var(--card);border-radius:8px;padding:14px;margin:18px 0;scroll-margin-top:110px;border-left:4px solid var(--pos)}
article.neg{border-left-color:var(--neg)}header{font-size:18px}.tag{float:right;font-size:14px;color:var(--mut)}
svg{width:100%;height:260px;background:#0b1317;border-radius:6px;margin:10px 0}dl{display:grid;grid-template-columns:7em 1fr;gap:2px 10px;margin:0 0 8px}
dt{color:var(--mut)}dd{margin:0}a{color:#8fd3ff}nav{position:sticky;top:0;background:var(--bg);padding:8px 0;display:flex;gap:6px;flex-wrap:wrap;z-index:1}
nav a{padding:4px 8px;border-radius:4px;background:var(--card);text-decoration:none;font-size:14px}nav a.neg{color:var(--neg)}
</style></head><body><main>
<h1>Break &amp; Retest: ${pos.length} positive, ${neg.length} negative Beispiele</h1>
<p>Regel (Lib <code>breakRetests</code>): Level = Pivot (Fraktal 2/2), Break = erster Schluss jenseits, Retest = erstes Gegen-Pivot, dessen Docht das Level bis ${BR_RETEST_TOLERANZ_PIPS} Pip erreicht,
Target = Extrem zwischen Break und Retest. Gilt bis Schluss zurück durchs Level (nicht gehalten) oder Target. M5, GBP/EUR/XAU, ab 16.11., Break 08–21 Uhr. Zeiten Berlin.
Pfeiltasten ← → springen von Karte zu Karte. Positiv grün, negativ pink.</p>
<nav>${karten.map((_, i) => `<a href="#b${i + 1}" class="${i >= pos.length ? 'neg' : ''}">#${i + 1}</a>`).join('')}</nav>
${karten.join('\n')}
</main><script>{const n=${karten.length};let i=0;addEventListener('keydown',e=>{if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;
i=Math.max(1,Math.min(n,i+(e.key==='ArrowRight'?1:-1)));document.getElementById('b'+i).scrollIntoView({behavior:'smooth'});});}</script></body></html>`;
fs.writeFileSync(path.join(out, 'galerie.html'), html);
console.log(`${pos.length} positiv, ${neg.length} negativ → ${path.join(out, 'galerie.html')}`);
