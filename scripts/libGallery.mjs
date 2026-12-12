// Gemeinsamer Teil der Lib-Beispielgalerien (CLAUDE.md › Neue Lib-Erkennung): echte M5-Kerzen laden (Cache in .debug/lib-galerie),
// Auswahl verteilen, Karten mit Mini-Kerzengrafik und Chart-Link als eine durchklickbare Seite schreiben.
import fs from 'node:fs';
import path from 'node:path';
import { createServer } from 'vite';
import { DOB_SITE_URL } from '../src/dobAlarm.js';

export const SYMS = ['GBPUSD', 'EURUSD', 'XAUUSD'];
export const SEC = 300;
const root = path.resolve(import.meta.dirname, '..'), cache = path.join(root, '.debug', 'lib-galerie');

export async function ladeKerzen(von) {
  fs.mkdirSync(cache, { recursive: true });
  const datei = s => path.join(cache, `${s}-5m.json`);
  const fehlt = SYMS.filter(s => process.argv.includes('--refresh') || !fs.existsSync(datei(s)));
  if (fehlt.length) {
    let envDir = root;
    while (!fs.existsSync(path.join(envDir, '.env')) && path.dirname(envDir) !== envDir) envDir = path.dirname(envDir);
    const server = await createServer({ root, envDir, server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' });
    const { fetchInitialCandles } = await server.ssrLoadModule('/src/forexCandles.js');
    for (const s of fehlt) {
      const rows = await fetchInitialCandles(s, '5m', Math.ceil((Date.now() / 1000 - von) / SEC) + 600, Date.now());
      fs.writeFileSync(datei(s), JSON.stringify(rows.map(({ time, open, high, low, close }) => ({ time, open, high, low, close }))));
    }
    await server.close();
  }
  return Object.fromEntries(SYMS.map(s => [s, JSON.parse(fs.readFileSync(datei(s)))]));
}

export const berlin = t => new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(t * 1000);
export const stunde = t => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', hour: '2-digit', hourCycle: 'h23' }).format(t * 1000));
export const pip = s => (s === 'XAUUSD' ? 0.1 : 0.0001); // Anzeige: XAU in 10 Cent
export const preis = (s, p) => p.toFixed(s === 'XAUUSD' ? 2 : 5);
// Gleichmäßig über die Kandidaten verteilt (nicht die ersten n), damit die Galerie mehrere Tage und Lagen zeigt.
export const verteilt = (liste, n) => (liste.length <= n ? liste : Array.from({ length: n }, (_, i) => liste[Math.floor((i + 0.5) * liste.length / n)]));
// GALERIE_BASIS=http://localhost:<port>/trading-monitor/ verlinkt auf den lokalen Dev-Server statt auf GitHub Pages.
const BASIS = process.env.GALERIE_BASIS ?? DOB_SITE_URL;
export const chartLink = (s, replay, param) => `${BASIS}#/?instrument=${s}&bar=5m&replay=${replay}${param ? `&${param}` : ''}`;

// k: { s, kerzen, von, bis (Zeiten des Ausschnitts), titel, tag, negativ, linien: [{ preis, von, bis?, farbe, gestrichelt? }],
//   marker: [{ zeit, text, oben, farbe }], zeilen: [[name, wert]], link, linkText }
function svg(k) {
  const c = k.kerzen, a = Math.max(0, c.findIndex(q => q.time >= k.von)), e = c.findLastIndex(q => q.time <= k.bis);
  const ks = c.slice(Math.max(a, e - 180), e + 1), W = 900, H = 260, bw = W / ks.length;
  const preise = [...ks.flatMap(q => [q.high, q.low]), ...k.linien.map(l => l.preis)];
  const hi = Math.max(...preise), lo = Math.min(...preise), y = p => 8 + (hi - p) / (hi - lo || 1) * (H - 16);
  const xi = t => { const i = ks.findIndex(q => q.time >= t); return i < 0 ? W : (i + 0.5) * bw; };
  let s = ks.map((q, i) => { const f = q.close >= q.open ? '#26a69a' : '#ef5350', cx = (i + 0.5) * bw;
    return `<line x1="${cx}" x2="${cx}" y1="${y(q.high)}" y2="${y(q.low)}" stroke="${f}"/><rect x="${cx - bw * 0.35}" width="${bw * 0.7}" y="${Math.min(y(q.open), y(q.close))}" height="${Math.max(1, Math.abs(y(q.open) - y(q.close)))}" fill="${f}"/>`; }).join('');
  for (const l of k.linien) s += `<line x1="${l.von < ks[0].time ? 0 : xi(l.von)}" x2="${l.bis ? xi(l.bis) : W}" y1="${y(l.preis)}" y2="${y(l.preis)}" stroke="${l.farbe}" stroke-width="1.5"${l.gestrichelt ? ' stroke-dasharray="5 4"' : ''}/>`;
  for (const m of k.marker) { const q = ks.find(v => v.time === m.zeit); if (q) s += `<text x="${xi(m.zeit)}" y="${m.oben ? y(q.high) - 10 : y(q.low) + 16}" fill="${m.farbe}" font-size="12" text-anchor="middle">${m.text}</text>`; }
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${s}</svg>`;
}

export function schreibeSeite(datei, { titel, regel, positiv, negativ }) {
  const karten = [...positiv, ...negativ.map(k => ({ ...k, negativ: true }))].map((k, i) => `<article id="b${i + 1}" class="${k.negativ ? 'neg' : 'pos'}">
<header><b>#${i + 1}</b> ${k.titel}<span class="tag">${k.tag}</span></header>${svg(k)}<dl>${k.zeilen.map(([n, v]) => `<dt>${n}</dt><dd>${v}</dd>`).join('')}</dl>
<a href="${k.link}">${k.linkText}</a></article>`);
  const html = `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${titel}</title>
<meta name="claude:search" content="Galerie nummerierter Beispiele einer Chart-Erkennung aus echten M5-Kerzen. Jede Karte zeigt eine kleine Kerzengrafik mit den erkannten Punkten, die Zeiten und einen Chart-Link. Durchblättern per Pfeiltasten, positive und negative Fälle getrennt.">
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
<h1>${titel}: ${positiv.length} positive, ${negativ.length} negative Beispiele</h1>
<p>${regel} Zeiten Berlin. Pfeiltasten ← → springen von Karte zu Karte. Positiv grün, negativ pink.</p>
<nav>${karten.map((_, i) => `<a href="#b${i + 1}" class="${i >= positiv.length ? 'neg' : ''}">#${i + 1}</a>`).join('')}</nav>
${karten.join('\n')}
</main><script>{const n=${karten.length};let i=0;addEventListener('keydown',e=>{if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;
i=Math.max(1,Math.min(n,i+(e.key==='ArrowRight'?1:-1)));document.getElementById('b'+i).scrollIntoView({behavior:'smooth'});});}</script></body></html>`;
  fs.mkdirSync(path.dirname(datei), { recursive: true });
  fs.writeFileSync(datei, html);
  console.log(`${positiv.length} positiv, ${negativ.length} negativ → ${datei}`);
}
export const galerieDatei = name => path.join(root, '.debug', 'lib-galerie', `${name}.html`);
