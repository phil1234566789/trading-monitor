import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Das Füll-Skript rechnet beim Import los, deshalb prüft der Test den Eintrag im Quelltext.
const quelle = readFileSync(new URL('../scripts/dobTradeSetupsFill.mjs', import.meta.url), 'utf8');
const eintrag = v => quelle.split(`RUNS[lqRunId('${v}')] = `)[1]?.split(/[`'] };/)[0] ?? '';

describe('Lauf v15 (LQ-Sweep)', () => {
  it('hat eigene Version und Sortierung und nennt die neuen Regeln', () => {
    expect(eintrag('v15')).toContain("version: 'dob-lq-sweep-v15'");
    expect(eintrag('v15')).toContain('sort: 28');
    expect(eintrag('v15')).toContain('auch wenn ein 1H Inducement den Trade trägt');
    expect(eintrag('v15')).toContain('Sweep-Extrem bricht');
  });
  it('erbt die alte Inducement-Ausnahme von v14 nicht, v14 behält seinen Text', () => {
    expect(eintrag('v15')).not.toContain('gilt die HL-Sperre nicht');
    expect(eintrag('v15')).not.toContain("RUNS[lqRunId('v14')].description");
    expect(eintrag('v14')).toContain('trägt ein 1H Inducement den Trade, gilt die HL-Sperre nicht');
  });
});
