// Guards Struktur 2.0 aus dem Review: Schreibreihenfolge gleichzeitiger Einträge und Eingabefehler,
// die sonst still falsche Phasen liefern statt zu scheitern.
import { describe, it, expect } from 'vitest';
import { analyzeLevel, analyzeChain, phaseAt, structureContext } from '../src/structure2/structure2.js';

describe('Struktur 2.0 Guards', () => {
  it('gleiches knownAt: der zuletzt geschriebene Eintrag gewinnt, auch mit kleinerem von', () => {
    // Protected-Update (von 10) und rückwirkende Konsolidierung (von 5) im selben Schritt.
    const level = { tf: 'M5', segments: [
      { von: 0, phase: 'up', richtung: 'up', knownAt: 50 },
      { von: 10, phase: 'up', richtung: 'up', knownAt: 100 },
      { von: 5, phase: 'konsolidierung', richtung: 'up', knownAt: 100 },
    ] };
    expect(phaseAt(level, 20, { asOf: 100 }).phase).toBe('konsolidierung');
    expect(phaseAt(level, 20, { asOf: 99 }).phase).toBe('up');
  });

  it('unbekannte Zeitebene wirft statt einer leeren Ebene', () => {
    expect(() => analyzeLevel([], { tf: 'M1' })).toThrow(/Zeitebene/);
  });

  it('vorgegebene Zonen: Aliasse wie in ob_zones werden normalisiert, Unbekanntes wirft', () => {
    const ch = analyzeChain({ '1h': [], '5m': [] }, { chain: ['1H', 'M5'], zones: [{ tf: '15M', dir: 1, bottom: 1, top: 2, startTime: 0 }] });
    expect(ch.zones[0]).toMatchObject({ tf: 'M15', knownAt: 1800 });
    expect(() => analyzeChain({ '1h': [], '5m': [] }, { chain: ['1H', 'M5'], zones: [{ tf: '2h', dir: 1, bottom: 1, top: 2, startTime: 0 }] })).toThrow(/Zeitebene/);
  });

  it('ohne Instrument keine OB-Erkennung (sonst stille Forex-Schwelle für XAU)', () => {
    const c = Array.from({ length: 50 }, (_, i) => ({ time: i * 3600, open: 1, high: 2 + (i % 7), low: 0.5, close: 1.5 }));
    expect(analyzeChain({ '1h': c, '5m': [] }, { chain: ['1H', 'M5'] }).zones).toEqual([]);
  });

  it('structureContext ohne asOf wirft', () => {
    const ch = analyzeChain({ '1h': [], '5m': [] }, { chain: ['1H', 'M5'] });
    expect(() => structureContext(ch, { tradeRichtung: 'short' })).toThrow(/asOf/);
  });
});
