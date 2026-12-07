import { describe, expect, it } from 'vitest';
import { dobRunTradeChartUrl } from '../src/dobAlarm.js';

describe('dobRunTradeChartUrl', () => {
  const row = { run_id: 'dob-lq-sweep-v4', setup_id: 'dob:XAUUSD:-1:1793339700:1793351100:a', instrument: 'XAUUSD' };
  it('Replay am Schluss der M5-Kerze des Entries (XAU 30.10. 10:23 → 10:25 Berlin), dob-Key mit Lauf', () => {
    const url = new URL(dobRunTradeChartUrl({ ...row, entry_time: 1793352180 }).replace('#/', ''));
    expect(url.searchParams.get('replay')).toBe('1793352300');
    expect(url.searchParams.get('dob')).toBe('dob-lq-sweep-v4:dob:XAUUSD:-1:1793339700:1793351100:a');
  });
  it('Entry genau auf einer M5-Grenze: Schluss dieser Kerze, nicht deren Beginn', () => {
    expect(dobRunTradeChartUrl({ ...row, entry_time: 1793352300 })).toMatch(/replay=1793352600$/);
  });
});
