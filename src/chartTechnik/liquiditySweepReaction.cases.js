// Fälle LS-Reaktion. Format: test/chartTechnikCases.test.js. Beispiele: caseCandles/lsReaktionBeispiele.js (20 IN, 10 OUT, echte M5-Kerzen).
import { evaluateLiquiditySweepReaction, detectOrderBlocks, detectLiquidityLevels, LS_REACTION_EXTREME_PERIOD } from './index.ts';
import { obMinimum } from '../instrumentConfig.js';
import { LS_REAKTION_BEISPIELE } from './caseCandles/lsReaktionBeispiele.js';

const um = (t) => new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(t * 1000);
const GRUND = { sweepReactionInterrupted: 'Gegen-FVG vor dem Umkehr-OB', sweepExtremeBroken: 'Sweep-Extrem vor dem Umkehr-OB überboten' };
const kerzen = (b) => b.candles.map(([time, open, high, low, close, ignored]) => ({ time, open, high, low, close, ...(ignored ? { ignored: true } : {}) }));
// Eingaben wie der LQ-Algo (liquiditySweepSelection.js): OBs auf allen Kerzen, Kerzen und P2-Pivots ohne ignorierte.
const urteil = (b) => (candles) => {
  const clean = candles.filter((c) => !c.ignored);
  const r = evaluateLiquiditySweepReaction({ dir: b.dir, ls: { price: b.level.preis, touchedTime: b.touch } },
    { obs: detectOrderBlocks(candles, '5m', true, obMinimum(b.s, '5m')), candles: clean, pivots: detectLiquidityLevels(clean, LS_REACTION_EXTREME_PERIOD) });
  return { status: r.status, grund: r.reason ?? null, extrem: r.extreme ? { zeit: r.extreme.time, preis: r.extreme.price } : null,
    umkehrOb: r.reactionOb ? { startTime: r.reactionOb.startTime, top: r.reactionOb.top, bottom: r.reactionOb.bottom } : null };
};
const fall = (b) => {
  const seite = b.dir === 1 ? 'Hoch' : 'Tief', e = b.erwartet;
  return { fn: 'evaluateLiquiditySweepReaction', source: { asset: b.s, tf: 'M5' }, candles: kerzen(b), run: urteil(b), expected: e,
    name: `${e.status === 'in' ? 'IN' : 'OUT'} · ${b.s.slice(0, 3)} ${seite} ${um(b.level.zeit)}, Touch ${um(b.touch)}`,
    description: e.status === 'in' ? `Sweep-Extrem ${um(e.extrem.zeit)} hält bis zum Umkehr-OB ${um(e.umkehrOb.startTime)}.` : `${GRUND[e.grund]}.`,
    overlay: (r, c) => ({ levels: [{ dir: b.dir, price: b.level.preis, pivotTime: Math.max(b.level.zeit, c[0].time), endTime: b.touch, touched: true }],
      zones: r.umkehrOb ? [{ ...r.umkehrOb, endTime: c.at(-1).time, dir: -b.dir }] : [],
      markers: [{ time: b.touch, text: 'Touch' }, ...(r.extrem ? [{ time: r.extrem.zeit, text: r.status === 'in' ? 'Extrem' : 'Extrem überboten' }] : [])] }) };
};

export default {
  docs: {
    evaluateLiquiditySweepReaction: {
      text: 'LS-Reaktion: Ist die Preisreaktion an einem berührten LQ-Level ein Sweep? Sweep-Extrem = erster M5-Pivot ab der Touch-Kerze. '
        + 'Das erste Ereignis danach entscheidet (Short, Long gespiegelt): bullische M5-FVG → OUT, neues Hoch über dem Sweep-Extrem → OUT, bärischer M5-OB → IN (Umkehr-OB). '
        + 'Ohne Umkehr-OB ist sie offen. Dieselbe Funktion für TS1.1/TS2.0, den LQ-Algo des DOB und die M5 Analyse.',
      link: 'dob-setup.md#ls-reaktion--welcher-sweep-hat-den-dob-ausgelöst',
    },
  },
  cases: LS_REAKTION_BEISPIELE.map(fall),
};
