import {isArchiveInstrument} from '../../instrumentConfig.js';

const newYorkClock = new Intl.DateTimeFormat('en-US', {
  timeZone:'America/New_York',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23',
});
const REOPEN=18*60;
// FXCM liefert die 18:00-Minute nach einer Pause nie (Archiv 01.01.–14.11.2026: 0× 18:00, 221× 18:01).
const M1_REOPEN=REOPEN+1;

// Gemerkt, weil jeder OB-Lauf dieselben Lücken prüft (Forex sonntags Hunderte) und Intl dabei die meiste Zeit kostet.
const clocks=new Map();
function clock(at) {
  let known=clocks.get(at);
  if (!known) {
    const parts=Object.fromEntries(newYorkClock.formatToParts(at*1000).map(p=>[p.type,p.value]));
    known={day:parts.weekday,minutes:Number(parts.hour)*60+Number(parts.minute)};
    if (clocks.size>20000) clocks.clear();
    clocks.set(at,known);
  }
  return known;
}

// FXCM-Wochenschluss für XAU und SPX500 (gleiche Zeiten): 16:45 New York bis Sonntag18:00; beide US-DST-Grenzen folgen der Zone.
function closedAt(at,reopen) {
  const {day,minutes}=clock(at);
  return day==='Sat' || day==='Fri' && minutes>=16*60+45 || day==='Sun' && minutes<reopen;
}

export function goldWeekendGapCovered(from, to, reopen=REOPEN) {
  if (!Number.isFinite(from) || !Number.isFinite(to) || from > to) return false;
  if (from === to) return true;
  // Unter drei Tagen können beide geschlossenen Grenzen nur zum selben Wochenende gehören.
  return to-from <= 3*86400 && closedAt(from,reopen) && closedAt(to-0.001,reopen);
}

// Fehlende M1-Minuten [from,to) liegen komplett im Wochenende oder in der Tagespause Mo–Do ab 17:00 New York.
export function goldM1ClosureCovered(from, to) {
  if (goldWeekendGapCovered(from,to,M1_REOPEN)) return true;
  if (!Number.isFinite(from) || !Number.isFinite(to) || from >= to || to-from > (M1_REOPEN-17*60)*60) return false;
  const start=clock(from),end=clock(to-0.001);
  return ['Mon','Tue','Wed','Thu'].includes(start.day) && start.day===end.day && start.minutes>=17*60 && end.minutes<M1_REOPEN;
}

// FXCM-Forex (GBPUSD-Archiv 2026): Wochenschluss Fr ~16:58 bis So ~17:00 New York, sonntags bis 18:00 dünn; Tagespause Mo–Do
// um 17:00 New York, im Archiv bis zu 49 Minuten. Beides gilt als Marktschluss, damit Trades über Nacht nicht als lückenhaft enden.
const FOREX_CLOSE=16*60+50,FOREX_REOPEN_LATEST=18*60;
export function forexM1ClosureCovered(from, to) {
  if (!Number.isFinite(from) || !Number.isFinite(to) || from >= to || to-from > 3*86400) return false;
  const start=clock(from),end=clock(to-0.001);
  const weekend=({day,minutes})=>day==='Sat' || day==='Fri' && minutes>=FOREX_CLOSE || day==='Sun' && minutes<FOREX_REOPEN_LATEST;
  if (weekend(start) && weekend(end)) return true;
  return to-from <= (FOREX_REOPEN_LATEST-FOREX_CLOSE)*60 && ['Mon','Tue','Wed','Thu'].includes(start.day) && start.day===end.day
    && start.minutes>=FOREX_CLOSE && end.minutes<FOREX_REOPEN_LATEST;
}

// Gemeinsame M1-Lückenprüfung: [from,to) fehlt nicht oder liegt vollständig in einem Marktschluss des Instruments.
export function m1GapCovered(instrument, from, to) {
  if (from === to) return true;
  if (isArchiveInstrument(instrument)) return goldM1ClosureCovered(from, to);
  return instrument != null && forexM1ClosureCovered(from, to);
}

// Enthält [from,to) eine ganze Gold-Tagespause (17–18 Uhr New York)? Dann liegt ein Marktschluss darin, auch wenn der Feed erst Minuten später
// anläuft (18:02, 18:04) oder der Markt am US-Feiertag früher schloss. Nur für isMarketClose: lückenlos (m1GapCovered) ist so ein Stück nicht.
function containsGoldBreak(from,to) {
  for (let at=Math.ceil(from/3600)*3600; at+3600<=to; at+=3600) if (clock(at).minutes===17*60) return true;
  return false;
}

// Nächster Handelstag-Wechsel (Mo–Do 17:00 New York) mindestens eine Stunde nach at; ein Session-Beginn im Schließfenster ist derselbe Wechsel.
export function nextTradingDayChange(at) {
  let t=Math.ceil((at+3600)/3600)*3600;
  while (clock(t).minutes!==17*60 || !['Mon','Tue','Wed','Thu'].includes(clock(t).day)) t+=3600;
  return t;
}

// Ist die Lücke hinter rows[i] (ab from, wenn der Lauf erst in der Lücke beginnt) bis to ein Marktschluss, an dem OBs verfallen? Forex: mehrere Lücken im selben Schließfenster sind ein Schluss,
// der erste; sonntags ist der Handel bis 18:00 New York dünn, sonst verfiele dort alle paar Minuten jeder OB. Gold handelt im Fenster nicht, eine
// verirrte Minute darf die Pause danach nicht überbrücken. rows = geschlossene M1, aufsteigend.
export function isMarketClose(rows, i, instrument, to, from=rows[i].time+60) {
  const covered=(start,until)=>start<until && m1GapCovered(instrument,start,until);
  if (isArchiveInstrument(instrument)) return covered(from,to) || containsGoldBreak(from,to);
  if (!covered(from,to)) return false;
  for (let j=i; j>0 && covered(rows[j].time,to); j--) if (covered(rows[j-1].time+60,rows[j].time)) return false;
  return true;
}
