// Struktur 2.0: Kontext für das DOB-Setup (Spec §5.2), streng as-of.
// Trend/Countertrend misst die Ebene direkt über der untersten (F1/F2). Ziel: im Countertrend die
// nähere Kante des ersten unberührten Gegen-OB (15m/1h), im Trend das vorige Extrem der Ebene darüber,
// erweitert um nah beieinanderliegende Level (Cluster, target-findung.md) bis zur ferneren Kante.
import { phaseAt } from './chain.js';
import { firstAfter } from './pivots.js';
import { zoneZu } from './zoneEdge.js';
import { candleInvalidatesOrderBlock, candleTouchesOrderBlock } from '../orderBlockDetection.js';

const ZIEL_ZONE_TFS = new Set(['1H', 'M15']);
// ponytail: Cluster-Abstand 0,5 × ATR der Ebene darüber ist ein Regler, im Handbuch nicht beziffert.
const CLUSTER_ATR = 0.5;

const lastClose = (candles, sec, t) => candles[firstAfter(candles, t - sec) - 1] ?? null;

// Berührt eine Kerze zwischen from und to den Preis? Feinste Ebene zuerst, gröbere nur davor.
function touched(levels, from, to, hit) {
  let covered = Infinity;
  for (let i = levels.length - 1; i >= 0; i--) {
    const L = levels[i];
    for (let i = firstAfter(L.candles, from - 1); i < L.candles.length; i++) {
      const c = L.candles[i];
      if (c.time >= covered || c.time + L.sec > to) break;
      if (hit(c)) return true;
    }
    if (L.candles.length) covered = Math.min(covered, L.candles[0].time);
  }
  return false;
}

function erreicht(fine, ziel, d, ref, asOf) {
  for (let i = firstAfter(fine.candles, ref - fine.sec); i < fine.candles.length; i++) {
    const c = fine.candles[i];
    if (c.time + fine.sec > asOf) break;
    if (d < 0 ? c.low <= ziel.preis : c.high >= ziel.preis) {
      return { ...ziel, erreicht: true, erreichtZeit: c.time, erreichtKnownAt: c.time + fine.sec };
    }
  }
  return { ...ziel, erreicht: false, erreichtZeit: null, erreichtKnownAt: null };
}

function zoneZiel(ch, levels, d, ref, price) {
  const zs = ch.zones.filter(z => ZIEL_ZONE_TFS.has(z.tf) && z.dir === -d && z.knownAt <= ref
    && (d < 0 ? z.top < price : z.bottom > price)
    && !touched(levels, z.knownAt, ref, c => { const k = zoneZu(z, c.time); return candleTouchesOrderBlock(c, k) || candleInvalidatesOrderBlock(c, k); }));
  if (!zs.length) return null;
  const z = zoneZu(zs.reduce((a, b) => (d < 0 ? (b.top > a.top ? b : a) : (b.bottom < a.bottom ? b : a))), ref);
  return { preis: d < 0 ? z.top : z.bottom, tf: z.tf, zeit: z.startTime, zone: { tf: z.tf, startTime: z.startTime, bottom: z.bottom, top: z.top } };
}

function extremZiel(levels, d, ref, price) {
  const typ = d < 0 ? 'low' : 'high';
  const untouched = (L, p) => p.knownAt <= ref && (d < 0 ? p.preis < price : p.preis > price)
    && !touched(levels, p.zeit + L.sec, ref, c => (d < 0 ? c.low < p.preis : c.high > p.preis));
  const cand = L => L.pivots.filter(p => p.typ === typ && untouched(L, p)).map(p => ({ tf: L.tf, zeit: p.zeit, preis: p.preis }));
  const oben = levels.slice(0, -1).flatMap(cand);
  if (!oben.length) return null;
  const primary = oben.reduce((a, b) => (d < 0 ? (b.preis > a.preis ? b : a) : (b.preis < a.preis ? b : a)));
  const parent = levels.at(-2);
  const pc = lastClose(parent.candles, parent.sec, ref);
  const tol = CLUSTER_ATR * ((pc && parent.atr[parent.candles.indexOf(pc)]) ?? 0);
  // Cluster = alle unberührten Level im Abstand ≤ tol um die Primärmarke; keine Kettenbildung,
  // sonst wandert das Ziel über eine Treppe kleiner M5-Tiefs beliebig weit.
  // Erst nach Abstand filtern, dann auf Berührung prüfen: alle M5-Pivots zu prüfen kostete Pivots × Kerzen.
  const near = p => Math.abs(p.preis - primary.preis) <= tol;
  const fineLevel = levels.at(-1);
  const fein = fineLevel.pivots.filter(p => p.typ === typ && near(p) && untouched(fineLevel, p)).map(p => ({ tf: fineLevel.tf, zeit: p.zeit, preis: p.preis }));
  const cluster = [...oben.filter(near), ...fein]
    .sort((a, b) => (b.preis - a.preis) * -d);
  const far = cluster.reduce((a, b) => (d < 0 ? (b.preis < a.preis ? b : a) : (b.preis > a.preis ? b : a)));
  return { preis: far.preis, tf: far.tf, zeit: far.zeit, cluster };
}

// Ein festgehaltenes Ziel (z. B. der Dealing Range ab dem POI) später auf Touch prüfen.
export function zielErreicht(ch, ziel, { tradeRichtung, ab, asOf }) {
  const fine = ch.levels[ch.kette.at(-1)];
  return erreicht(fine, ziel, tradeRichtung === 'long' ? 1 : -1, ab, asOf);
}

export function structureContext(ch, { asOf, tradeRichtung }) {
  if (!Number.isFinite(asOf)) throw new Error('structure2: structureContext braucht asOf (Sekunden)');
  const levels = ch.kette.map(tf => ch.levels[tf]);
  const fine = levels.at(-1), parent = levels.at(-2);
  const d = tradeRichtung === 'long' ? 1 : -1;
  const name = d > 0 ? 'up' : 'down';
  const ebenen = levels.map(L => {
    const p = phaseAt(L, asOf, { asOf });
    return { tf: L.tf, phase: p.phase, richtung: p.richtung, status: p.status, quelle: p.quelle, protected: p.protected };
  });
  const pr = parent ? ebenen.at(-2).richtung : null;
  const klasse = pr ? (pr === name ? 'trend' : 'countertrend') : null;
  // BOS da = der jüngste Bruch per Schluss (CHoCH oder BOS) zeigt in Trade-Richtung; Zeit = Beginn
  // dieser Folge gleichgerichteter Brüche (XAU 16.10.: Drehung 11:30, nicht die späteren BOS).
  const brueche = fine.events.filter(e => (e.typ === 'choch' || e.typ === 'bos') && e.knownAt <= asOf);
  let kipp = null;
  for (let i = brueche.length - 1; i >= 0 && brueche[i].richtung === name; i--) kipp = brueche[i];
  const bosDa = !!kipp;
  const dr = fine.drehungen.filter(x => x.knownAt <= asOf).at(-1) ?? null;

  let ziel = null, zielTyp = null;
  const ref = klasse === 'countertrend' && bosDa ? kipp.knownAt : asOf;
  const pc = lastClose(fine.candles, fine.sec, ref);
  if (pc) {
    if (klasse === 'countertrend') { ziel = zoneZiel(ch, levels, d, ref, pc.close); zielTyp = ziel && 'htf_ob'; }
    if (!ziel && parent) { ziel = extremZiel(levels, d, ref, pc.close); zielTyp = ziel && 'extrem'; }
    if (ziel) ziel = erreicht(fine, ziel, d, ref, asOf);
  }
  return {
    kette: [...ch.kette], ebenen, klasse,
    bosPflicht: klasse === 'countertrend', bosDa, bosZeit: bosDa ? kipp.zeit : null,
    drehung: dr ? { zeit: dr.zeit, richtung: dr.richtung, poi: dr.poi } : null,
    zielTyp, ziel, ziele: ziel ? [ziel] : [], zielRef: ziel ? ref : null,
    ranges: ebenen.map(e => ({ tf: e.tf, protected: e.protected })),
  };
}

// Flache Felder je Trade für die Messung (AK 5): Klasse über der Ebene vor M5, oberste Ebene als großer Trend,
// BOS im Countertrend. Kein Gate, nur Beschreibung des Kontexts zum Entry.
export function messFelder(ch, { asOf, tradeRichtung }) {
  const ctx = structureContext(ch, { asOf, tradeRichtung });
  const name = tradeRichtung === 'long' ? 'up' : 'down';
  const ebene = tf => ctx.ebenen.find(e => e.tf === tf) ?? {};
  // Messplan Schnitt 1: „ohne“ großen Trend = oberste Ebene in Konsolidierung oder unbestätigt.
  const top = ebene(ctx.kette[0]);
  const gross = ['konsolidierung', 'unbestaetigt'].includes(top.phase) ? null : top.richtung;
  return {
    kette: ctx.kette.join('>'),
    klasse: ctx.klasse,
    gross: gross ? (gross === name ? 'mit' : 'gegen') : 'ohne',
    bosDa: ctx.bosDa,
    bosZeit: ctx.bosZeit,
    drehung: !!ctx.drehung,
    zielTyp: ctx.zielTyp,
    zielPreis: ctx.ziel?.preis ?? null,
    ...Object.fromEntries(ctx.ebenen.map(e => [`phase${e.tf}`, e.phase])),
  };
}
