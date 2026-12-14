// Route d (M1-Engulfing, Lauf dob-setup-v4) auf der Statistikseite: eigene Kachel statt a/b, Paar-ID der Zeile ohne Routen-Suffix.
import { it, expect } from 'vitest';
import { dobRouteStats, dobShownRoutes } from '../src/dobTradeStatistics.js';
import { dobPairIdOf } from '../src/dobSetupChecklist.js';

const row = (route, max_r, sl_hit) => ({ route, max_r, sl_hit, ambiguous_r: null, outcome: sl_hit ? 'loss' : 'success', entry_time: 1 });

it('ein Lauf mit Route d zeigt nur Route d, sonst a und b', () => {
  expect(dobShownRoutes([row('d', 2, false)])).toEqual(['d']);
  expect(dobShownRoutes([row('a', 2, false)])).toEqual(['a', 'b']);
  expect(dobShownRoutes([])).toEqual(['a', 'b']);
});

it('Route d wird gezählt: 1 Win, 2 Loss bei 2R = 33,3 %, −0 R', () => {
  const d = dobRouteStats([row('d', 2, false), row('d', 0, true), row('d', 1, true)], 2).d;
  expect(d).toMatchObject({ success: 1, loss: 2, sumR: 0 });
  expect(d.winrate).toBeCloseTo(1 / 3);
});

it('Paar-ID aus der Lauf-Zeile: Suffix :d fällt weg wie :a und :b', () => {
  expect(dobPairIdOf({ setup_id: 'dob:XAUUSD:-1:1:2:d' })).toBe('dob:XAUUSD:-1:1:2');
  expect(dobPairIdOf({ setup_id: 'dob:XAUUSD:-1:1:2:a' })).toBe('dob:XAUUSD:-1:1:2');
});
