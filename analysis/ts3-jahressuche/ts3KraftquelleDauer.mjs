// Messung: Wie lange nach dem 1H-OB-Retest trägt die Kraftquelle noch einen Entry? Nur Merkmale aus den Rohdateien von ts3Suche.mjs
// (.debug/ts3) plus M5-Berührungen der Box bis zum Entry; kein Filter, keine Regel. Schreibt kraftquelle-dauer-<symbol>-2026.md.
// Aufruf: node analysis/ts3-jahressuche/ts3KraftquelleDauer.mjs [--symbol XAUUSD]
import fs from 'node:fs';
import path from 'node:path';
import { ladeTs3, root } from './ts3Laden.mjs';
import { kennzahlen } from './ts3Kennzahlen.mjs';

const SYMBOL = process.argv.includes('--symbol') ? process.argv[process.argv.indexOf('--symbol') + 1] : 'XAUUSD';
const ctx = await ladeTs3(SYMBOL), { tradeSetup3Trades, ts3EinEntryEinTrade } = ctx.ts3;
const roh = fs.readdirSync(path.join(root, '.debug', 'ts3')).filter(f => f.startsWith(`${SYMBOL}-`)).sort()
  .flatMap(f => JSON.parse(fs.readFileSync(path.join(root, '.debug', 'ts3', f), 'utf8')).rows).sort((a, b) => a.entryTime - b.entryTime);
const m5 = ctx.candles['5m'], atrAt = ctx.lib.closedHourAtrResolver(m5);
const ab = t => { let lo = 0, hi = m5.length; while (lo < hi) { const m = (lo + hi) >> 1; if (m5[m].time < t) lo = m + 1; else hi = m; } return lo; };

// Berührungen der Box auf M5 ab der 1H-Retest-Kerze, nur Kerzen, die zum Entry geschlossen sind (kausal). Box mit den Kanten vom Entry.
function messe(r, box) {
  const kerzen = m5.slice(ab(box.retestZeit), ab(r.entryTime - 299));
  if (kerzen.some(c => c.time + 300 > r.entryTime)) throw new Error(`Lookahead: ${r.entryTime}`);
  const touch = kerzen.filter(c => c.low <= box.top && c.high >= box.bottom).map(c => c.time);
  if (!touch.length) return null;
  const vor = t => touch.findLast(x => x <= t), std = s => s / 3600, atr = atrAt(r.entryTime);
  const start = r.m5Start?.zeit, letztVorStart = start != null ? vor(start) : null;
  return { box, erst: std(r.entryTime - touch[0]), letztEntry: std(r.entryTime - touch.at(-1) - 300),
    letztSchenkel: letztVorStart != null ? std(r.entryTime - letztVorStart) : null, schenkel: start != null && start <= r.entryTime ? std(r.entryTime - start) : null,
    retests: touch.filter((t, i) => i === 0 || t - touch[i - 1] > 300).length, boxAtr: atr ? (box.top - box.bottom) / atr : null,
    inBox: r.entryPrice <= box.top && r.entryPrice >= box.bottom, touch };
}
const lebt = z => z.tod?.docht.totAb == null;
// Zweite Zeile je Eimer: ohne Entries, bei denen die vorige Position derselben Ebene noch läuft (Regel src/dobOnePosition.js, Ende = 2R/SL),
// damit sich Dauer-Effekt und Doppel-Entries nicht vermischen. Gesperrt wird über alle Entries der Ebene, auch die ohne Box-Berührung.
const { dobOpenPositionBlocked } = await ctx.server.ssrLoadModule('/src/dobOnePosition.js');
const mit = (list, boxVon) => { const e = list.map(r => ({ r, entryTime: r.entryTime, endTime: r.r2.recognizedAt ?? (r.r2.status === 'unknown' ? r.entryTime : null), key: SYMBOL }));
  const zu = new Set([...dobOpenPositionBlocked(e)].map(x => x.r));
  return list.map(r => ({ r, zu: zu.has(r), m: boxVon(r) && messe(r, boxVon(r)) })).filter(x => x.m); };
const FREI = '↳ ohne Entries bei laufender Position', frei = l => l.filter(x => !x.zu);
// Ebene c: jeder DOB-Entry mit lebendem 1H-OB-Retest in Trade-Richtung; bei mehreren Boxen die mit dem jüngsten 1H-Retest.
const juengste = r => r.boxen.filter(lebt).reduce((a, z) => (!a || z.retestZeit > a.retestZeit ? z : a), null);
const fest = k => r => ['m5Swing', 'm5Intern', 'm5Bos', 'h1Target', 'h1Swing', 'h1Intern'].every(b => r[k][b]);
const EBENEN = [
  ['a', 'Lauf v4 (hinterer OB2, Kraftquelle stirbt)', mit(tradeSetup3Trades(roh), r => r.quelle)],
  ['b', 'erster Lauf (ohne OB-Auswahl, ohne „Kraftquelle stirbt“)', mit(ts3EinEntryEinTrade(roh).filter(r => fest('okOhneTod')(r) && r.okOhneTod.m5AusH1Box), r => r.quelleOhneTod)],
  ['c', 'alle Engulfing-Entries am DOB mit lebendem 1H-OB-Retest', mit(ts3EinEntryEinTrade(roh).filter(r => r.ok.h1Retest), juengste)]];

const B = (s, o) => new Date(s * 1000).toLocaleString('de-DE', { timeZone: 'Europe/Berlin', ...o });
const zeit = s => B(s, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const halb = x => (+B(x.r.entryTime, { month: 'numeric' }) <= 6 ? 1 : 2);
const k = l => kennzahlen(l.map(x => x.r)), kurz = l => { const z = k(l); return `${z.n} · ${z.win}/${z.loss} · ${z.wr}`; };
const zeile = (name, l) => { const z = k(l); return `| ${name} | ${z.n} | ${z.win} / ${z.loss} | ${z.wr} | ${z.maxDd} | ${z.sumR} | ${kurz(l.filter(x => halb(x) === 1))} | ${kurz(l.filter(x => halb(x) === 2))} |`; };
const KOPF = n => `| ${n} | Trades | W / L | Winrate | Max-DD | ΣR | 1. Halbjahr (n · W/L · WR) | 2. Halbjahr (n · W/L · WR) |\n|---|---|---|---|---|---|---|---|`;
const STD = [[0.5, '< 30 min', '30 min'], [1, '30–60 min', '60 min'], [2, '1–2 h', '2 h'], [4, '2–4 h', '4 h'], [8, '4–8 h', '8 h'], [Infinity, '> 8 h']];
const eimer = (l, wert, grenzen, kum, zwei) => grenzen.flatMap(([bis, name, kurzName], i) => { const sub = l.filter(x => wert(x) != null && wert(x) < bis && (kum || i === 0 || wert(x) >= grenzen[i - 1][0]));
  return [zeile(kum ? (bis === Infinity ? 'alle' : `bis ${kurzName}`) : name, sub), ...(zwei ? [zeile(FREI, frei(sub))] : [])]; });
const tabellen = (l, titel, wert, grenzen = STD, zwei = false) => [`**${titel}**`, '', KOPF('Eimer'), ...eimer(l, wert, grenzen, false, zwei), '', KOPF('kumuliert'), ...eimer(l, wert, grenzen, true, zwei), ''];

const md = [`# Kraftquelle: Dauer vom 1H-OB-Retest bis zum Entry · ${SYMBOL} 2026`, '',
  'Nur Messung, keine Regel. Ergebnis je Trade: TP 2R gegen SL (bis eins von beiden erreicht ist). Winrate = Win / (Win + Loss).',
  'Die Dauer ist am Entry bekannt: gezählt werden nur M5-Kerzen, die zum Entry geschlossen sind (das Skript bricht sonst ab).', ''];

// 1 · Der Fall Gold-Long 10.12. 13:42
const fall = EBENEN[0][2].find(x => zeit(x.r.entryTime) === '10.12., 13:42');
if (fall) {
  const { r, m } = fall, laeufe = [];
  for (const t of m.touch) { const l = laeufe.at(-1); if (l && t - l[1] <= 300) l[1] = t; else laeufe.push([t, t]); }
  md.push('## 1 · Der Fall Gold-Long 10.12.2026, Entry 13:42', '',
    `- 1H-OB ${zeit(m.box.startTime)}, Box ${m.box.bottom.toFixed(2)}–${m.box.top.toFixed(2)} (${(m.box.top - m.box.bottom).toFixed(2)} $ hoch = ${m.boxAtr.toFixed(1)} H1-ATR), 1H-Retest-Kerze ${zeit(m.box.retestZeit)}.`,
    `- Erste M5-Berührung der Box: ${zeit(m.touch[0])}. Bis zum Entry ${m.erst.toFixed(1)} h.`,
    `- Berührungen bis zum Entry: ${laeufe.length} getrennte Phasen, zusammen ${m.touch.length} M5-Kerzen (${(m.touch.length * 5 / 60).toFixed(1)} h) in der Box: ${laeufe.map(([a, b]) => `${zeit(a)}–${B(b + 300, { hour: '2-digit', minute: '2-digit' })}`).join(' · ')}.`,
    `- M5-Schenkel-Start ${zeit(r.m5Start.zeit)} @ ${r.m5Start.preis.toFixed(2)}; letzte Berührung davor: ${zeit(m.touch.findLast(t => t <= r.m5Start.zeit))}. Entry ${r.entryPrice.toFixed(2)} liegt ${m.inBox ? 'in' : 'außerhalb'} der Box.`, '');
}

// 2 · Tabellen je Ebene
md.push('## 2 · Dauer bis zum Entry, drei Ebenen', '',
  'Lesart „erster Retest“ = erste M5-Berührung der Box ab der 1H-Retest-Kerze. Lesart „letzter Retest“ = letzte M5-Berührung vor dem Start des internen M5-Schenkels (Ebene a, b) bzw. vor dem Entry (Ebene c, dort gibt es keine Schenkel-Bedingung).', '');
for (const [id, name, l] of EBENEN) {
  md.push(`### Ebene ${id} · ${name} · ${l.length} Trades`, '', KOPF('Gruppe'), zeile('alle', l), zeile(FREI, frei(l)), zeile('Entry-Kurs in der Box', l.filter(x => x.m.inBox)), zeile('Entry-Kurs außerhalb der Box', l.filter(x => !x.m.inBox)), '',
    ...tabellen(l, 'Seit dem ersten Retest', x => x.m.erst, STD, true),
    ...tabellen(l, id === 'c' ? 'Seit der letzten Berührung vor dem Entry' : 'Seit der letzten Berührung vor dem Schenkel-Start', x => (id === 'c' ? x.m.letztEntry : x.m.letztSchenkel), STD, true));
}
// Gegenüberstellung an den zwei Stellen, an denen die Eimer auseinanderlaufen; je Ebene, damit sichtbar ist, ob es überall trägt.
md.push('## 2b · Gegenüberstellung je Ebene', '', KOPF('Gruppe'), ...EBENEN.flatMap(([id, , l]) => [[`${id} · bis 8 h seit erstem Retest`, x => x.m.erst < 8], [`${id} · über 8 h seit erstem Retest`, x => x.m.erst >= 8],
  [`${id} · Box unter 1 H1-ATR`, x => x.m.boxAtr < 1], [`${id} · Box ab 1 H1-ATR`, x => x.m.boxAtr >= 1]].flatMap(([name, f]) => [zeile(name, l.filter(f)), zeile(FREI, frei(l.filter(f)))])), '');
// 3 · Mitgenommene Merkmale auf der größten Basis
const C = EBENEN[2][2];
md.push('## 3 · Weitere Merkmale (Ebene c)', '',
  ...tabellen(C, 'Boxhöhe in H1-ATR', x => x.m.boxAtr, [[1, '< 1 ATR', '1 ATR'], [2, '1–2 ATR', '2 ATR'], [3, '2–3 ATR', '3 ATR'], [5, '3–5 ATR', '5 ATR'], [Infinity, '> 5 ATR']]),
  ...tabellen(C, 'Zahl der Retests (getrennte Berührungs-Phasen) bis zum Entry', x => x.m.retests, [[2, '1', '1'], [3, '2', '2'], [4, '3', '3'], [6, '4–5', '5'], [Infinity, '6 und mehr']]),
  ...tabellen(C, 'Dauer M5-Schenkel-Start bis Entry', x => x.m.schenkel));
// 4 · Lauf v4 einzeln
const sign = r => (r.direction === 'long' ? 1 : -1), ERG = { success: 'Win', loss: 'Loss' };
const link = r => `https://phil1234566789.github.io/trading-monitor/#/?dob=dob-setup-v4:dob:${SYMBOL}:${sign(r)}:${r.ob1.find(o => !o.andere.some(c => c.rear)).startTime}:${r.ob2.startTime}:d&instrument=${SYMBOL}&bar=5m&replay=${(Math.floor(r.entryTime / 300) + 2) * 300}`;
md.push('## 4 · Lauf v4 einzeln, längste Dauer zuerst', '', '| Asset | Richtung | Datum | Entry (Berlin) | seit erstem Retest | seit letzter Berührung vor Schenkel-Start | Retests | Box in H1-ATR | Entry in Box | Ergebnis | Chart |', '|---|---|---|---|---|---|---|---|---|---|---|',
  ...[...EBENEN[0][2]].sort((a, b) => b.m.erst - a.m.erst).map(({ r, m }) => `| ${SYMBOL === 'XAUUSD' ? 'Gold' : SYMBOL} | ${r.direction === 'long' ? 'Long' : 'Short'} | ${B(r.entryTime, { dateStyle: 'medium' })} | ${B(r.entryTime, { hour: '2-digit', minute: '2-digit' })} | ${m.erst.toFixed(1)} h | ${m.letztSchenkel.toFixed(1)} h | ${m.retests} | ${m.boxAtr.toFixed(1)} | ${m.inBox ? 'ja' : 'nein'} | ${ERG[r.r2.status] ?? r.r2.status} | [Chart](${link(r)}) |`), '');
fs.writeFileSync(path.join(root, 'analysis', 'ts3-jahressuche', `kraftquelle-dauer-${SYMBOL.toLowerCase()}-2026.md`), md.join('\n'));
console.log(EBENEN.map(([id, , l]) => `${id}: ${l.length}`).join(' · '), '· c mit mehreren lebenden Boxen:', C.filter(x => x.r.boxen.filter(lebt).length > 1).length);
await ctx.server.close();
