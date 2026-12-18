// Trade-Setup 3.0: die acht Bedingungen des Mustertrades (Gold-Short 12.11.2026, Long gespiegelt) mit Stand asOf auf einer
// Struktur-2.0-Kette mit internem Zickzack auf 4H/1H/M5 (analyzeChain, internEbenen). Entry und DOB-Paar liefert der Aufrufer
// (src/tradeSetup3.js); hier steht nur, ob die Struktur den Entry trägt. Spezifikation test/tradeSetup3.test.js.
import { phaseAt } from './chain.js';
import { strukturAnalyse, trendExtrem } from './h4Analyse.js';
import { retestPivotTod, RETEST_PIVOT_BRUCH } from './retestPivotTod.js';

// Reihenfolge der Bedingungen: M5-Analyse 1–4, H1-Analyse 5–8.
export const TRADE_SETUP_3_BEDINGUNGEN = ['m5Swing', 'm5Intern', 'm5Bos', 'm5AusH1Box', 'h1Retest', 'h1Target', 'h1Swing', 'h1Intern'];
// Die Kraftquelle stirbt, sobald ein Docht das Pivot des M5-Schenkels in die Box überbietet (retestPivotTod).
export const TRADE_SETUP_3_PIVOT_BRUCH = 'docht';

// Interner Schenkel einer Ebene mit Stand asOf: Richtung, Start (Kurs-Extrem) und die BOS in Schenkel-Richtung seit dem Wechsel.
// Ein Gegen-BOS oder Docht-Bruch des Ursprungs wechselt den Schenkel (internerZickzack.js), damit ist ein früherer BOS aufgehoben.
export function internerSchenkel(chain, tf, asOf) {
  const F = chain.levels[tf].intern, segs = F.segments.filter(s => s.knownAt <= asOf);
  const wechsel = segs.findLast(s => s.status === 'rueckwirkend');
  if (!wechsel) return { richtung: null, bos: 0, start: null, bosListe: [] };
  const richtung = segs.at(-1).richtung;
  const bosListe = F.bos.filter(b => b.knownAt <= asOf && b.knownAt >= wechsel.knownAt && b.richtung === richtung);
  return { richtung, bos: bosListe.length, start: wechsel.start, bosListe };
}

// direction 'short' | 'long'. ok = die acht Bedingungen mit der Kraftquellen-Regel, treffer = alle acht bestanden.
// okOhneTod/quelleOhneTod/quelleMit sind Messfelder (Stand ohne die Regel bzw. je Bruch-Art), kein Filter.
export function tradeSetup3(chain, { asOf, direction, entryPrice }) {
  const r = direction === 'long' ? 'up' : 'down', d = direction === 'long' ? 1 : -1;
  const m5 = strukturAnalyse(chain, { tf: 'M5', asOf }), h1 = strukturAnalyse(chain, { tf: '1H', asOf });
  const m5i = internerSchenkel(chain, 'M5', asOf), h1i = internerSchenkel(chain, '1H', asOf), h4i = internerSchenkel(chain, '4H', asOf);
  const h4 = phaseAt(chain.levels['4H'], asOf, { asOf });
  // Kraftquelle: 1H-OB-Retests in Trendrichtung (strukturAnalyse.retests: berührt, nicht gebrochen, Target nicht erreicht).
  const M5i = chain.levels.M5.intern;
  const boxen = (h1.trend === r ? h1.retests.filter(z => z.dir === d) : [])
    .map(z => ({ ...z, tod: Object.fromEntries(RETEST_PIVOT_BRUCH.map(b => [b, retestPivotTod(z, M5i, asOf, b)])) }));
  const lebt = (z, b) => z.tod[b].totAb == null;
  // Der interne M5-Schenkel beginnt in der Box und nach ihrem Retest.
  const passt = z => m5i.start && m5i.start.preis <= z.top && m5i.start.preis >= z.bottom && m5i.start.zeit >= z.retestZeit;
  const quelleOhneTod = boxen.find(passt) ?? null;
  const quelleMit = Object.fromEntries(RETEST_PIVOT_BRUCH.map(b => [b, boxen.find(z => passt(z) && lebt(z, b)) ?? null]));
  const quelle = quelleMit[TRADE_SETUP_3_PIVOT_BRUCH];
  const jenseits = p => Number.isFinite(p) && (p - entryPrice) * d > 0;
  // Bedingung 6: Target-Extrem des laufenden 1H-Trends (trendExtrem, wie im Chart) oder das nächste ungebrochene, nachgerückte Protected
  // der Gegenseite jenseits des Entrys.
  const h1Ende = h1.trend === r ? trendExtrem(chain, { tf: '1H', asOf }) : null, extrem = jenseits(h1Ende?.preis) ? h1Ende.preis : null;
  const prot = h1.protected.filter(p => !p.ursprung && !p.choch && p.typ === (d > 0 ? 'high' : 'low') && jenseits(p.preis))
    .reduce((a, p) => (!a || Math.abs(p.preis - entryPrice) < Math.abs(a.preis - entryPrice) ? p : a), null);
  // Short-/Long-Target der H1 Analyse: nur Merkmal.
  const target = h1.targets.find(t => t.art === 'target' && t.seite === direction && jenseits(t.preis));
  const fest = { m5Swing: m5.trend === r, m5Intern: m5i.richtung === r, m5Bos: m5i.richtung === r && m5i.bos >= 1,
    h1Target: extrem != null || !!prot, h1Swing: h1.trend === r, h1Intern: h1i.richtung === r };
  const ok = { ...fest, m5AusH1Box: !!quelle, h1Retest: boxen.some(z => lebt(z, TRADE_SETUP_3_PIVOT_BRUCH)) };
  return { ok, treffer: TRADE_SETUP_3_BEDINGUNGEN.every(k => ok[k]), okOhneTod: { ...fest, m5AusH1Box: !!quelleOhneTod, h1Retest: boxen.length > 0 },
    m5Trend: m5.trend, m5Intern: m5i.richtung, m5Bos: m5i.richtung === r ? m5i.bos : 0, m5BosListe: m5i.bosListe, m5Start: m5i.start,
    h1Trend: h1.trend, h1Intern: h1i.richtung, boxen, quelle, quelleOhneTod, quelleMit, h1Target: target?.preis ?? null,
    h1TargetWahrsch: target?.wahrscheinlichkeit ?? null, h1Extrem: extrem, h1Protected: prot?.preis ?? null,
    h4Phase: h4.phase ?? null, h4Richtung: h4.richtung ?? null, h4Intern: h4i.richtung };
}

// Löst die Kerze eines M5-OB (zeit = Impulskerze C2) einen internen M5-BOS in Trade-Richtung aus? Merkmal, kein Filter. null = nein.
export function tradeSetup3ObBos(chain, { zeit, direction, asOf }) {
  const b = chain.levels.M5.intern.bos.find(b => b.zeit === zeit && b.richtung === (direction === 'long' ? 'up' : 'down') && b.knownAt <= asOf);
  return b ? { nr: b.nr, levelZeit: b.level.zeit, level: b.level.preis } : null;
}
