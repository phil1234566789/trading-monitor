// Trade-Setup 3.0: die acht Bedingungen des Mustertrades (Gold-Short 12.11.2026, Long gespiegelt) mit Stand asOf auf einer
// Struktur-2.0-Kette mit internem Zickzack auf 4H/1H/M5 (analyzeChain, internEbenen). Entry und DOB-Paar liefert der Aufrufer
// (src/tradeSetup3.js); hier steht nur, ob die Struktur den Entry trägt. Spezifikation test/tradeSetup3.test.js.
import { phaseAt } from './chain.js';
import { strukturAnalyse, trendExtrem } from './h4Analyse.js';
import { internerSchenkel, gueltigeM5Bos, h1Fall, m5Gegenstruktur } from './strukturCheck.js';
import { retestPivotTod, RETEST_PIVOT_BRUCH } from './retestPivotTod.js';

// Reihenfolge der Bedingungen: M5-Analyse 1–4, H1-Analyse 5–8, dann die gemeinsame M5-Gegenstruktur (m5Gegenstruktur): m5Struktur (sie ist
// gebrochen), fvg (kein unberührter OB mit offener FVG hinter dem Entry-OB) und entryOb (ein neuer OB nach OB2 nur als oberer OB nach dem Bruch).
export const TRADE_SETUP_3_BEDINGUNGEN = ['m5Swing', 'm5Intern', 'm5Bos', 'm5AusH1Box', 'h1Retest', 'h1Target', 'h1Swing', 'h1Intern', 'm5Struktur', 'fvg', 'entryOb'];
// Die Kraftquelle stirbt, sobald ein Docht das Pivot des M5-Schenkels in die Box überbietet (retestPivotTod).
export const TRADE_SETUP_3_PIVOT_BRUCH = 'docht';

// direction 'short' | 'long'. ok = die Bedingungen mit der Kraftquellen-Regel, treffer = alle bestanden. entryOb { startTime, nachOb2 }.
// okOhneTod/quelleOhneTod/quelleMit sind Messfelder (Stand ohne die Regel bzw. je Bruch-Art), kein Filter.
export function tradeSetup3(chain, { asOf, direction, entryPrice, entryOb = null }) {
  const r = direction === 'long' ? 'up' : 'down', d = direction === 'long' ? 1 : -1;
  const m5 = strukturAnalyse(chain, { tf: 'M5', asOf }), h1 = strukturAnalyse(chain, { tf: '1H', asOf });
  const m5i = internerSchenkel(chain, 'M5', asOf), h1i = internerSchenkel(chain, '1H', asOf), h4i = internerSchenkel(chain, '4H', asOf);
  const h4 = phaseAt(chain.levels['4H'], asOf, { asOf });
  // Kraftquelle: 1H-OB-Retests in Trendrichtung (strukturAnalyse.retests: berührt, nicht gebrochen, Target nicht erreicht).
  const M5i = chain.levels.M5.intern;
  const boxen = (h1.trend === r ? h1.retests.filter(z => z.dir === d) : [])
    .map(z => ({ ...z, tod: Object.fromEntries(RETEST_PIVOT_BRUCH.map(b => [b, retestPivotTod(z, M5i, asOf, b)])) }));
  const lebt = (z, b) => z.tod[b].totAb == null;
  // Der M5-Schenkel mit dem gültigen BOS beginnt in der Box und nach ihrem Retest. Es muss nicht der laufende sein: der Rücklauf zum OB dreht
  // den internen Schenkel oft, bevor der Entry kommt. Der jüngste passende zählt.
  const passtZu = (z, s) => !!s && s.preis <= z.top && s.preis >= z.bottom && s.zeit >= z.retestZeit;
  const bosAlle = gueltigeM5Bos(chain, { r, asOf });
  const start = bosAlle.findLast(b => boxen.some(z => passtZu(z, b.start) && lebt(z, TRADE_SETUP_3_PIVOT_BRUCH)))?.start ?? m5i.start;
  const bosListe = bosAlle.filter(b => b.start === start), m5Bos = bosListe.length >= 1;
  const passt = z => passtZu(z, start);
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
  // h1Intern steht auch im Warte-Fall auf ja (1H intern dagegen, 1H-Swing mit, interne M5-Struktur gebrochen); h1Fall nennt den Grund.
  const fall = h1Fall({ r, trend: h1.trend, intern: h1i.richtung, bos: m5Bos });
  const gegen = m5Gegenstruktur(chain, { r, asOf, entryObStart: entryOb?.startTime });
  const fest = { m5Swing: m5.trend === r, m5Intern: m5i.richtung === r || m5Bos, m5Bos,
    h1Target: extrem != null || !!prot, h1Swing: h1.trend === r, h1Intern: !!fall,
    m5Struktur: gegen.gebrochen, fvg: !gegen.offen.length, entryOb: !entryOb?.nachOb2 || gegen.oberer?.startTime === entryOb.startTime };
  const ok = { ...fest, m5AusH1Box: !!quelle, h1Retest: boxen.some(z => lebt(z, TRADE_SETUP_3_PIVOT_BRUCH)) };
  return { ok, treffer: TRADE_SETUP_3_BEDINGUNGEN.every(k => ok[k]), okOhneTod: { ...fest, m5AusH1Box: !!quelleOhneTod, h1Retest: boxen.length > 0 },
    m5Trend: m5.trend, m5Intern: m5i.richtung, m5Bos: bosListe.length, m5BosListe: bosListe, m5Start: start, gegenstruktur: gegen,
    h1Trend: h1.trend, h1Intern: h1i.richtung, h1Fall: fall, boxen, quelle, quelleOhneTod, quelleMit, h1Target: target?.preis ?? null,
    h1TargetWahrsch: target?.wahrscheinlichkeit ?? null, h1Extrem: extrem, h1Protected: prot?.preis ?? null,
    h4Phase: h4.phase ?? null, h4Richtung: h4.richtung ?? null, h4Intern: h4i.richtung };
}

// Löst die Kerze eines M5-OB (zeit = Impulskerze C2) einen internen M5-BOS in Trade-Richtung aus? Merkmal, kein Filter. null = nein.
export function tradeSetup3ObBos(chain, { zeit, direction, asOf }) {
  const b = chain.levels.M5.intern.bos.find(b => b.zeit === zeit && b.richtung === (direction === 'long' ? 'up' : 'down') && b.knownAt <= asOf);
  return b ? { nr: b.nr, levelZeit: b.level.zeit, level: b.level.preis } : null;
}
