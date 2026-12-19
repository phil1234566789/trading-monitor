// Tick/Anzeige und Strategieabstände sind getrennt: Gold-Schwellen stammen aus dem September-Test.
// 15M-Gold = 1 Forex-Pip x strategyScale (wie 15M-Forex), noch nicht gemessen.
// Forex-FVG-Mindestgrößen in Pip: einzige Quelle für alle drei OB-Erkennungskopien und über obMinimum für jeden
// Aufrufer (Chart, ob_zones, Alarme, DOB, MCP). Ein Aufrufer mit eigener Schwelle wich still vom Chart ab (DOB-POI
// lief mit der 0,05-%-Schwelle). Herleitung der Werte: Kommentare in src/chartTechnik/orderBlockDetection.js.
// 1H 2 Pip statt 3 auf Philips Entscheidung: 2-Pip-Lücken tragen auf 1H einen OB, kleinere nicht; H4 unverändert.
export const FOREX_MIN_FVG_PIPS = { '1m': 1, '3m': 1, '5m': 0.4, '15M': 1, '1H': 2, '4H': 4 };
const FOREX_PIP = 0.0001;
// obMinimum nur für HTF: M1/M5 bleiben null, weil obMinimum(…,'5m') in Konfig-Fingerprints steht
// (setup1Configuration); der Erkennungs-Default liest dieselbe Tabelle, die Schwelle ist also identisch.
const FOREX_MIN_FVG = Object.fromEntries(['15M', '1H', '4H'].map(tf => [tf, FOREX_MIN_FVG_PIPS[tf] * FOREX_PIP]));

// Alle handelbaren Instrumente der App, Reihenfolge = Reiter im Chart.
export const INSTRUMENTS = ['GBPUSD', 'EURUSD', 'XAUUSD', 'US500'];

// US500 (FXCM SPX500): vorläufige Skala aus einer Woche M5-Spannen gegen GBPUSD (10.–17.12.2026), noch nicht gemessen wie bei Gold.
// Mindest-FVG daher nur die Forex-Pips mal Skala; die DOB-Grenzen bleiben offen (null).
const US500_SCALE = 18000;
// 1 Pip = 1 Punkt, damit Cockpit und LS2-Label dieselbe Zahl zeigen wie Messwerkzeug und Skala.
const US500 = { precision: 2, tick: 0.01, pip: 1, strategyScale: US500_SCALE, archiveOnly: true, unit: 'Punkte',
  minFvg: Object.fromEntries(Object.entries(FOREX_MIN_FVG_PIPS).map(([tf, pips]) => [tf, Number((pips * FOREX_PIP * US500_SCALE).toFixed(2))])),
  dobMaxPositiveZoneGap: null, dobPoiMaxAtr: null };

// archiveOnly: nur das FXCM-Archiv, kein Nachladen, Pausen und Wochenende nach dem Gold-Kalender (goldWeekendGap.js).
// unit: Anzeige in ganzen Preispunkten statt Pips; null = Pips.
export function instrumentConfig(symbol) {
  if (symbol === 'US500') return US500;
  return symbol === 'XAUUSD'
    ? { precision: 2, tick: 0.01, pip: 0.01, strategyScale: 15000, archiveOnly: true, unit: 'USD',
        // M5: kleine FVG (unter 5 % der ATR) nur mit starker OB-Kerze, siehe minFvgAnKerze (orderBlockDetection.js).
        minFvg: { '5m': { atrAnteil: 0.05, koerperAtr: 1 }, '15M': 1.5, '1H': 2.53, '4H': 6.19 }, dobMaxPositiveZoneGap: 2,
        // POI (DOB-Setup v1): max. Abstand OB1 ↔ H1/H4-Zone in H1-ATR, gemessen nur für XAU 2026 (Philip, Q16).
        dobPoiMaxAtr: 1.5 }
    : { precision: 5, tick: 0.00001, pip: FOREX_PIP, strategyScale: 1, archiveOnly: false, unit: null, minFvg: FOREX_MIN_FVG, dobMaxPositiveZoneGap: null,
        // Je Forex-Paar eigens gemessen (analysis/dob-setup/source-g-<paar>-2026.json, Plateau mit Retest): GBP 0,8–1,1, EUR 0,6–0,9.
        dobPoiMaxAtr: { GBPUSD: 1, EURUSD: 0.8 }[symbol] ?? null };
}

export const isArchiveInstrument = symbol => instrumentConfig(symbol).archiveOnly;

export function strategyDistance(forexPriceDistance, symbol) {
  return forexPriceDistance * instrumentConfig(symbol).strategyScale;
}

// Zahl (Preisabstand), { atrAnteil, koerperAtr } oder null (Default der Erkennung); auflösen nur über minFvgAnKerze.
export function obMinimum(symbol, timeframe) {
  return instrumentConfig(symbol).minFvg[timeframe] ?? null;
}

export function minFvgText(min) {
  if (min == null || typeof min === 'number') return String(min?.toLocaleString('de-DE') ?? 'Standard');
  return `${(min.atrAnteil * 100).toLocaleString('de-DE')} % der ATR (darunter nur mit Kerzenkörper ab ${min.koerperAtr.toLocaleString('de-DE')} × ATR)`;
}

// Forex-Paare (GBPUSD/EURUSD) brauchen 5 Nachkommastellen, BTC-USDT 2 — siehe
// cfg.pricePrecision in supabase/functions/poi-watcher/index.ts (dieselbe Zuordnung).
export function pricePrecisionForInstrument(instrument) {
  return instrument === "BTC-USDT" ? 2 : instrumentConfig(instrument).precision;
}
