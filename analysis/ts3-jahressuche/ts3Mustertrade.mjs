// Spec-Fall der Jahressuche: Gold-Short 12.11.2026, Entry 14:09 Berlin (3938,00, SL 3948,35) muss als Treffer herauskommen.
// Aufruf: node analysis/ts3-jahressuche/ts3Mustertrade.mjs   (Exit 1, wenn eine Bedingung den Mustertrade verwirft)
import { ladeTs3 } from './ts3Laden.mjs';
import { ts3Kern } from './ts3Kern.mjs';

const ctx = await ladeTs3('XAUUSD'), k = ts3Kern({ symbol: 'XAUUSD', ...ctx });
const zeit = s => new Date(s * 1000).toLocaleString('de-DE', { timeZone: 'Europe/Berlin', dateStyle: 'short', timeStyle: 'short' });
const ENTRY = Date.parse('2026-11-12T14:09:00+01:00') / 1000;
const at = k.sessionEnden(0).find(e => e > ENTRY);
const t0 = performance.now(), s = k.sessionEntries(at);
console.log(`Session bis ${zeit(at)}: ${s.obs} M5-OBs, ${s.mitEngulfing} mit Engulfing, ${s.entries.length} davon OB2 eines DOB (${Math.round(performance.now() - t0)} ms)`);
for (const e of s.entries) console.log(` ${e.direction} BOS ${JSON.stringify(k.bosDerKerze(k.kette(e.entryTime), e.ob2.startTime, e.direction, e.entryTime))} andere ${JSON.stringify(e.ob1.map(o => o.andere.map(c => `${zeit(c.startTime)}${c.rear ? ' hinten' : ' vorn'}`)))}`,` ${e.direction} Entry ${zeit(e.entryTime)} ${e.entryPrice} SL ${e.stopPrice} · OB2 ${zeit(e.ob2.startTime)} ${e.ob2.bottom}–${e.ob2.top} · OB1 ${e.ob1.map(o => `${zeit(o.startTime)} ${o.bottom}–${o.top}`).join(' | ')}`);
const m = s.entries.find(e => e.entryTime === ENTRY && e.direction === 'short');
if (!m) { console.log('MUSTERTRADE FEHLT: kein DOB-Entry 14:09 short'); await ctx.server.close(); process.exit(1); }
const t1 = performance.now(), chain = k.kette(ENTRY), t2 = performance.now(), p = k.pruefe(chain, ENTRY, 'short', m.entryPrice);
console.log(`Kette ${Math.round(t2 - t1)} ms, Prüfung ${Math.round(performance.now() - t2)} ms`);
console.log(JSON.stringify({ ...p, m5BosListe: p.m5BosListe.map(b => ({ level: b.level.preis, levelZeit: zeit(b.level.zeit), bruch: zeit(b.zeit), nr: b.nr })),
  m5Start: p.m5Start && { ...p.m5Start, zeit: zeit(p.m5Start.zeit) },
  boxen: p.boxen.map(z => ({ start: zeit(z.startTime), retest: zeit(z.retestZeit), bottom: z.bottom, top: z.top })), quelle: p.quelle && zeit(p.quelle.startTime) }, null, 1));
console.log('2R:', k.ausgang(m).status, '· Extrem:', JSON.stringify(k.zuTarget(m, p.h1Extrem)), '· Protected:', JSON.stringify(k.zuTarget(m, p.h1Protected)));
// Kraftquelle muss auch nach der Regel „Pivot überboten = tot“ leben; die Lib-Option der Struktur-Analyse muss dieselben Boxen liefern.
const lebend = p.boxen.filter(z => z.tod.docht.totAb == null).map(z => z.startTime);
const option = ctx.lib.strukturAnalyse(chain, { tf: '1H', asOf: ENTRY, retestPivotBruch: 'docht' }).retests.filter(z => z.dir === -1).map(z => z.startTime);
console.log('Kraftquelle lebt:', !!p.quelleMit.docht, '· Pivot', JSON.stringify(p.quelle?.tod.docht.pivot && { ...p.quelle.tod.docht.pivot, zeit: zeit(p.quelle.tod.docht.pivot.zeit) }), '· Option gleich:', JSON.stringify(lebend) === JSON.stringify(option));
const fehlt = [...Object.entries(p.ok).filter(([, v]) => !v).map(([n]) => n), ...(p.quelleMit.docht ? [] : ['kraftquelleTot']), ...(JSON.stringify(lebend) === JSON.stringify(option) ? [] : ['optionWeichtAb'])];
console.log(fehlt.length ? `MUSTERTRADE VERWORFEN von: ${fehlt.join(', ')}` : 'MUSTERTRADE IST TREFFER');
await ctx.server.close();
process.exit(fehlt.length ? 1 : 0);
