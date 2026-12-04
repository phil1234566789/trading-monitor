import {expect,it} from 'vitest';
import {STRATEGY_SETUP_KEYS,normalizeStrategySetup,strategySetupLabel} from '../src/strategySetupLabels.js';

it('merges only the two assigned LS categories under the canonical setup1 key',()=>{
 expect(STRATEGY_SETUP_KEYS).toEqual(['setup1','setup3','setup4','continuation','unknown']);
 for(const key of ['countertrend','setup2','setup1']){
  expect(normalizeStrategySetup(key)).toBe('setup1');
  expect(strategySetupLabel(key)).toBe('Setup 1 mit LS');
 }
});
it('preserves open continuation, unproven setups and the remaining numbers',()=>{
 for(const key of ['setup3','setup4','continuation','unknown','unclear',null])expect(normalizeStrategySetup(key)).toBe(key);
 expect(normalizeStrategySetup('trendContinuation')).toBe('continuation');
 expect(strategySetupLabel('trendContinuation')).toBe('Trendfortführung · Setup offen');
});
