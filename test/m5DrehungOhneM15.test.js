// Spezifikation: In der M5-Analyse fällt M15 ganz weg, auch als POI der Drehung (Philip, 16.12.2026: „kA dann lass M15 zeug erst mal weg“;
// dob-setup.md). Gold, Replay 11.06.2026 01:32 Berlin. 1H-Drehungen und der H1-Kind-Retest behalten M15.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { analyzeChain } from '../src/chartTechnik/index.ts';

const { asOf, ...bars } = JSON.parse(readFileSync(new URL('./fixtures/top-down-wurzel/xau-2026-06-11.json', import.meta.url), 'utf8'));
const chain = analyzeChain(bars, { stand: asOf });
const B = s => Date.parse(`2026-${s}+02:00`) / 1000;

describe('M5-Drehung ohne M15-POI: Gold, Replay 11.06.2026 01:32', () => {
  it('keine M5-Drehung hat eine M15-Zone als POI (vorher 08.06. 03:25, 07:30 und 10.06. 16:55 an M15-OBs)', () => {
    expect(chain.levels.M5.drehungen.filter(d => d.poi.tf === 'M15')).toEqual([]);
  });

  it('Gegenprobe: die M5-Drehung 09.06. 18:05 am 1H-OB 4339,71–4353,35 bleibt', () => {
    expect(chain.levels.M5.drehungen.find(d => d.zeit === B('06-09T18:05'))?.poi).toEqual({ art: 'zone', tf: '1H', bottom: 4339.71, top: 4353.35 });
  });

  it('Gegenprobe: die Kette kennt die M15-Zonen weiter (1H-Drehungen, H1-Kind-Retest)', () => {
    expect(chain.zones.some(z => z.tf === 'M15' && z.bottom === 4181.44 && z.top === 4187.35)).toBe(true);
  });
});
