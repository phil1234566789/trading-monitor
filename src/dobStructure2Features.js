// Struktur-2.0-Etiketten je DOB-Entry (Lauf dob-lq-sweep-v4): reine Beschreibung, kein Filter. dobStructure2Chain: je Ebene die letzten
// PANE_LOAD-Kerzen, nur geschlossene (c.time + bar <= asOf), 4H/1H/15m mit Session-Markierung, M5 nur mit Spread-Hour-Flag. Ein anderes
// Kerzenfenster ändert Pivots und Phasen. Chart-Pane und Trade-Setup 3.0 nehmen die fortgeschriebene Kette ab festem Start (strukturKette);
// dobStructure2Chain/Watcher folgt (Task dobstructure2chain-watcher-auf-strukturkette-umstellen).
import { analyzeChain, strukturAnalyse, phaseAt, messFelder, PANE_LOAD, PANE_ROWS, BAR_SEC, kettenKerzen } from './chartTechnik/index.ts';

const BAR_TF = { '4h': '4H', '1h': '1H', '15m': 'M15', '5m': 'M5' };
export const DOB_STR2_KEYS = Object.freeze({ '4H': 'str2_h4', '1H': 'str2_h1', M5: 'str2_m5', kontext: 'str2_ctx' });

// Letzte n geschlossene Kerzen bis asOf (Kerzen aufsteigend). Binärsuche: der Lauf v8b baut Tausende Ketten über die Jahreshistorie.
function fenster(candles, sec, asOf, n) {
  let lo = 0, hi = candles.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (candles[m].time + sec <= asOf) lo = m + 1; else hi = m; }
  return candles.slice(Math.max(0, lo - n), lo);
}

// candles: { '4h', '1h', '15m', '5m' } roh (unmarkiert), sessions/offset wie markIgnored im Chart.
// internEbenen (optional): Ebenen mit internem Zickzack (Trade-Setup 3.0 nimmt 4H/1H/M5); ohne die Vorgabe von analyzeChain.
export function dobStructure2Chain({ instrument, candles, sessions, offset, asOf, internEbenen }) {
  const bars = Object.fromEntries(PANE_LOAD.map(([bar, n]) => [bar, kettenKerzen(bar, fenster(candles[bar] ?? [], BAR_SEC[BAR_TF[bar]], asOf, n), sessions, offset)]));
  return analyzeChain({ instrument, ...bars }, { stand: asOf, ...(internEbenen ? { internEbenen } : {}) });
}

const lsJson = (l, tf, closed, sec, asOf) => ({ typ: l.typ, zeit: l.zeit, preis: l.preis, sweepZeit: l.sweepZeit, frueherSchenkel: !!l.frueherSchenkel,
  // Schluss jenseits des Levels nach dem Sweep bis asOf: dann lebt der LS nicht mehr (h4Poi.js, LS-Ausnahme endet). Das Ende über
  // „LS-Target erreicht“ steckt nur im Zustand von poiStand und fehlt hier. M5 nie: die Analyse zeigt dort nur lebende LS, deren Leben erst
  // mit dem IN beginnt; ein Schluss davor strich sonst GBP 01.09. 03:45.
  ...(tf === 'M5' && { verbraucht: l.verbraucht }),
  gebrochen: tf !== 'M5' && closed.some(c => c.time > l.sweepZeit && c.time + sec <= asOf && (l.typ === 'low' ? c.close < l.preis : c.close > l.preis)) });

// Eine Ebene: Phase wie im Pane (phaseAt), dazu die H4/H1/M5 Analyse (LS, Targets mit Wahrscheinlichkeit, POIs).
function ebene(chain, tf, asOf) {
  const L = chain.levels[tf];
  const p = phaseAt(L, asOf, { asOf });
  const a = strukturAnalyse(chain, { tf, asOf });
  const ls = a.ls.map(l => lsJson(l, tf, L.candles, L.sec, asOf));
  // M5: jeder gezeigte, nicht verbrauchte LS zählt, wie bei der Kraft (h4Poi.js, zaehlen).
  const lebend = seite => ls.filter(l => (tf === 'M5' ? !l.verbraucht : !l.gebrochen && !l.frueherSchenkel) && l.typ === (seite === 'long' ? 'low' : 'high'));
  const targets = a.targets.map(t => ({ art: t.art, seite: t.seite, preis: t.preis, ...(t.wahrscheinlichkeit ? { wahrscheinlichkeit: t.wahrscheinlichkeit } : {}) }));
  const wahrscheinlich = targets.find(t => t.art === 'target' && t.wahrscheinlichkeit === 'wahrscheinlich')?.seite ?? 'keins';
  return { phase: p.phase ?? null, richtung: p.richtung ?? null, status: p.status ?? null, quelle: p.quelle ?? null,
    protected: p.protected ? { zeit: p.protected.zeit, preis: p.protected.preis } : null,
    trend: a.trend, wahrscheinlich, targets,
    ls_long: lebend('long').length, ls_short: lebend('short').length, ls,
    trend_poi: a.trendPoi && { seite: a.trendPoi.seite, preis: a.trendPoi.preis, gold: a.trendPoi.gold },
    ob_retest: a.obRetest ? { startTime: a.obRetest.startTime, retestZeit: a.obRetest.retestZeit } : null,
    // Die fortgeschriebene Kette (kettenVerlauf) trägt auch spätere Kerzen: nur eine zum Stand geschlossene zählt.
    kerzen_von: L.candles[0] && L.candles[0].time + L.sec <= asOf ? L.candles[0].time : null };
}

// M5-Regel „kein Gegen-Target, wenn 4H, 1H und M5 gleich laufen und ein M5-LS in diese Richtung lebt“ (trading 03-htf-bias.md) ist noch
// nicht auf main: hier nur als Kandidat aus dem Stand am Entry markiert, damit sie nachträglich ohne Neuberechnung anwendbar ist.
function m5TopDown(h4, h1, m5) {
  const r = m5.trend;
  const gleich = !!r && h4.richtung === r && h1.richtung === r;
  const lsMit = r === 'up' ? m5.ls_long : r === 'down' ? m5.ls_short : 0;
  const gegen = r === 'up' ? 'short' : 'long';
  return { gleich, ls_mit: lsMit, sperre: gleich && lsMit > 0 && m5.wahrscheinlich === gegen };
}

export function dobStructure2Features({ chain, asOf, direction }) {
  const [h4, h1, m5] = PANE_ROWS.map(tf => ebene(chain, tf, asOf));
  const tradeRichtung = direction === 'long' ? 'long' : 'short';
  return { [DOB_STR2_KEYS['4H']]: h4, [DOB_STR2_KEYS['1H']]: h1, [DOB_STR2_KEYS.M5]: m5,
    [DOB_STR2_KEYS.kontext]: { asOf, ...messFelder(chain, { asOf, tradeRichtung }), m5_topdown: m5TopDown(h4, h1, m5) } };
}
