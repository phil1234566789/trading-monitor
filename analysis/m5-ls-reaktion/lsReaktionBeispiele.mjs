// Erzeugt src/chartTechnik/caseCandles/lsReaktionBeispiele.js: 20 positive (IN) und 10 negative (OUT) Beispiele der LS-Reaktion aus
// echten M5-Kerzen (Gold, GBP ab Oktober 2026, Touch 08–21 Uhr Berlin). Level = M5-Fraktal P5. Jedes Beispiel wird auf seinem Ausschnitt
// nachgerechnet; nur Ausschnitte mit demselben Urteil wie auf allen Kerzen kommen hinein. Aufruf: node analysis/m5-ls-reaktion/lsReaktionBeispiele.mjs
import fs from 'node:fs';
import path from 'node:path';
import { ladeTs3, root } from '../ts3-jahressuche/ts3Laden.mjs';

const AB = Date.parse('2026-10-01T00:00:00Z') / 1000, out = [];
const stunde = t => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', hour: '2-digit', hourCycle: 'h23' }).format(t * 1000));
const tag = t => new Date(t * 1000).toISOString().slice(0, 10);
for (const s of ['XAUUSD', 'GBPUSD']) {
  const ctx = await ladeTs3(s), { markIgnoredCandles, detectOrderBlocks, detectLiquidityLevels, evaluateLiquiditySweepReaction } = ctx.lib;
  const { obMinimum } = await ctx.server.ssrLoadModule('/src/instrumentConfig.js');
  const m5 = markIgnoredCandles(ctx.candles['5m'].filter(c => c.time >= AB), ctx.sessions, t => ctx.berlin.berlinOffsetMinutes(t * 1000));
  const urteil = (rows, dir, level, touch) => {
    const clean = rows.filter(c => !c.ignored);
    const r = evaluateLiquiditySweepReaction({ dir, ls: { price: level.price, touchedTime: touch } },
      { obs: detectOrderBlocks(rows, '5m', true, obMinimum(s, '5m')), candles: clean, pivots: detectLiquidityLevels(clean, 2) });
    return { r, kurz: { status: r.status, grund: r.reason ?? null, extrem: r.extreme ? { zeit: r.extreme.time, preis: r.extreme.price } : null,
      umkehrOb: r.reactionOb ? { startTime: r.reactionOb.startTime, top: r.reactionOb.top, bottom: r.reactionOb.bottom } : null } };
  };
  const idx = new Map(m5.map((c, i) => [c.time, i])), p5 = detectLiquidityLevels(m5.filter(c => !c.ignored), 5);
  for (const dir of [1, -1]) for (const level of dir === 1 ? p5.highs : p5.lows) {
    if (!level.touched || !Number.isFinite(level.touchedTime)) continue;
    const touch = Math.floor(level.touchedTime / 300) * 300, h = stunde(touch);
    if (h < 8 || h >= 21 || !idx.has(touch)) continue;
    const { r, kurz } = urteil(m5, dir, level, touch);
    if (r.status !== 'in' && r.status !== 'out') continue;
    const ende = Math.max(touch, r.reactionOb?.startTime ?? 0, r.extreme?.time ?? 0) + (r.status === 'out' && !r.extreme ? 12 * 300 : 0);
    const von = Math.max(0, Math.min(idx.get(touch) - 25, Math.max(idx.get(level.pivotTime) ?? 0, idx.get(touch) - 90) - 8)), bis = Math.min(m5.length, (idx.get(ende) ?? idx.get(touch)) + 10);
    if (bis - von > 130) continue;
    const rows = m5.slice(von, bis);
    if (JSON.stringify(urteil(rows, dir, level, touch).kurz) !== JSON.stringify(kurz)) continue;
    out.push({ s, dir, level: { zeit: level.pivotTime, preis: level.price }, touch, erwartet: kurz, candles: rows.map(c => [c.time, c.open, c.high, c.low, c.close, ...(c.ignored ? [1] : [])]) });
  }
  await ctx.server.close();
}
// Auswahl: je Klasse gleichmäßig über Asset, Richtung und Tage; jüngste zuerst.
const nimm = (liste, n) => {
  const tage = new Set(), wahl = [], gruppen = Map.groupBy(liste.sort((a, b) => b.touch - a.touch), b => `${b.s}:${b.dir}`);
  for (let i = 0; wahl.length < n && i < 200; i++) for (const g of gruppen.values()) {
    const b = g.find(x => !tage.has(`${x.s}:${tag(x.touch)}`));
    if (!b || wahl.length >= n) continue;
    tage.add(`${b.s}:${tag(b.touch)}`); g.splice(g.indexOf(b), 1); wahl.push(b);
  }
  return wahl;
};
const wahl = [...nimm(out.filter(b => b.erwartet.status === 'in'), 20), ...nimm(out.filter(b => b.erwartet.grund === 'sweepReactionInterrupted'), 5), ...nimm(out.filter(b => b.erwartet.grund === 'sweepExtremeBroken'), 5)];
console.log('Kandidaten', out.length, 'gewählt', wahl.length, wahl.map(b => `${b.s.slice(0, 3)} ${b.dir} ${b.erwartet.status} ${b.erwartet.grund ?? ''} ${new Date(b.touch * 1000).toISOString().slice(5, 16)}Z h=${stunde(b.touch)} n=${b.candles.length}`).join('\n'));
fs.writeFileSync(path.join(root, 'src/chartTechnik/caseCandles/lsReaktionBeispiele.js'),
  `// Echte M5-Kerzen für die Fälle der LS-Reaktion (liquiditySweepReaction.cases.js): Gold und GBP ab Oktober 2026, Touch 08–21 Uhr Berlin.\n// Erzeugt von analysis/m5-ls-reaktion/lsReaktionBeispiele.mjs. Kerze = [time, open, high, low, close, ignored?].\nexport const LS_REAKTION_BEISPIELE = ${JSON.stringify(wahl).replace(/\},\{"s"/g, '},\n{"s"')};\n`);
process.exit(0);
