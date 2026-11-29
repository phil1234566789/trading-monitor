import { assumeFixtureH1Direction } from './helpers/fixtureH1Direction.js';
assumeFixtureH1Direction();
import { describe, it, expect } from 'vitest';
import { evaluateTradeSetupChecklist } from '../src/tradeSetupChecklist.js';
import { activeM1Context, buildM1Structure, m1PrerequisiteReason } from '../src/m1Structure.js';
import { evaluateM1Checklist, inactiveM1Checklist } from '../src/m1Checklist.js';
import h1 from './fixtures/gbpusd-h1-dr114-lifecycle.json';
import m5 from './fixtures/gbpusd-m5-dr114-close-reaction.json';
import sessions from './fixtures/gbpusd-m5-dr114-session-targets.json';
import m1 from './fixtures/gbpusd-m1-dr114-p5.json';

const at = clock => Date.parse(`2026-09-09T${clock}:00+02:00`) / 1000;
// Das TS2-Checklist-Panel ist durch die DOB Setup Checklist ersetzt (Philip); geprüft bleibt nur die TS2-M1-Auswertung selbst.
describe('TS2 M1 checklist at the DR114 example', () => {
  it.each([['09:25', true], ['10:05', true], ['10:05', false]])('evaluates the M1 entry at %s (news=%s)', (clock, withNews) => {
    const evaluatedAt = at(clock);
    const state = evaluateTradeSetupChecklist({ instrument: 'GBPUSD', evaluatedAt,
      h1Candles: h1.candles, m5Candles: m5, sessionConfigs: sessions.sessions,
      settings: { rangesFixedStartActive: true, rangesFixedStartTime: h1.cutoff },
      news: withNews ? [{ currency: 'USD', eventTime: at('10:05'), title: 'Testtermin' }] : [], newsLoadStatus: 'ready',
    });
    const context = activeM1Context(state);
    const check = context ? { ...evaluateM1Checklist({ context,
      structure: buildM1Structure(m1, context.anchor, evaluatedAt), candles: m1, evaluatedAt }), instrument: 'GBPUSD' }
      : { ...inactiveM1Checklist(m1PrerequisiteReason(state)), instrument: 'GBPUSD', evaluatedAt };
    if (clock === '10:05') {
      if (withNews) {
        expect(check.entry).toBeUndefined();
        return;
      }
      expect(check.fvg.candleTime).toBe(at('09:48'));
      // Der später bestätigte CHoCH darf den früheren Entry nicht rückwirkend freigeben.
      expect(check.entry).toBeNull();
    }
  });
});
