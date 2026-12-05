import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dobStructure2Chain, dobStructure2Features, DOB_STR2_KEYS } from '../src/dobStructure2Features.js';

const d = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-2026-10-16.json', import.meta.url)));
const B = s => Date.parse(s) / 1000;
const candles = { '4h': d['4h'], '1h': d['1h'], '15m': d['15m'], '5m': d['5m'] };
const feat = (c, asOf) => dobStructure2Features({ asOf, direction: 'short',
  chain: dobStructure2Chain({ instrument: 'XAUUSD', candles: c, sessions: [], offset: () => 120, asOf }) });

describe('dobStructure2Features (Lauf v4)', () => {
  it('kausal: Kerzen nach dem Entry und die offene Kerze ändern die Etiketten nicht', () => {
    const asOf = B('2026-10-16T13:07+02:00');
    const bisher = Object.fromEntries(Object.entries(candles).map(([bar, rows]) => [bar, rows.filter(c => c.time <= asOf)]));
    expect(feat(candles, asOf)).toEqual(feat(bisher, asOf));
  });

  it('liest dieselbe Phase wie die Spec (1H 16.10. 13:00 Korrektur) und schreibt alle Schlüssel', () => {
    const f = feat(candles, B('2026-10-16T13:00+02:00'));
    expect(Object.keys(f).sort()).toEqual(Object.values(DOB_STR2_KEYS).sort());
    expect(f.str2_h1.phase).toBe('korrektur');
    expect(['long', 'short', 'keins']).toContain(f.str2_m5.wahrscheinlich);
  });
});
