// Struktur 2.0: Kontext für das DOB-Setup (Spec §5.2), streng as-of.
// Trend/Countertrend misst die Ebene direkt über der untersten (F1/F2). Ziel: im Countertrend die
// nähere Kante des ersten unberührten Gegen-OB (15m/1h), im Trend das vorige Extrem der Ebene darüber,
// erweitert um nah beieinanderliegende Level (Cluster, target-findung.md) bis zur ferneren Kante.
import { phaseAt } from './chain.js';
import { DIR } from './level.js';

const ZIEL_ZONE_TFS = new Set(['1H', 'M15']);
// ponytail: Cluster-Abstand 0,5 × ATR der Ebene darüber ist ein Regler, im Handbuch nicht beziffert.
const CLUSTER_ATR = 0.5;

const lastClose = (candles, sec, t) => {
  let c = null;
  for (const k of candles) { if (k.time + sec <= t) c = k; else break; }
  return c;
};

// Berührt eine Kerze zwischen from und to den Preis? Feinste Ebene zuerst, gröbere nur davor.
function touched(levels, from, to, hit) {
  let covered = Infinity;
  for (let i = levels.length - 1; i >= 0; i--) {
    const L = levels[i];
    for (const c of L.candles) {
      if (c.time < from || c.time >= covered) continue;
      if (c.time + L.sec > to) break;
      if (hit(c)) return true;
    }
    if (L.candles.length) covered = Math.min(covered, L.candles[0].time);
  }
  return false;
}

function erreicht(fine, ziel, d, ref, asOf) {
  for (const c of fine.candles) {
    if (c.time + fine.sec <= ref) continue;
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
    && !touched(levels, z.knownAt, ref, c => (d < 0 ? c.low <= z.top : c.high >= z.bottom)));
  if (!zs.length) return null;
  const z = zs.reduce((a, b) => (d < 0 ? (b.top > a.top ? b : a) : (b.bottom < a.bottom ? b : a)));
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
  const cluster = [...oben, ...cand(levels.at(-1))].filter(p => Math.abs(p.preis - primary.preis) <= tol)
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
