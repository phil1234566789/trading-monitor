import {ref,watch} from 'vue';
import {formatDatedTime} from '../berlinTime.js';
import {collectDoubleOrderBlockPins} from '../doubleOrderBlockPin.js';
import {renderDoubleOrderBlocks,hitDoubleOrderBlock,doubleOrderBlockDetails} from '../doubleOrderBlockRendering.js';

export function useDoubleOrderBlockChart(context) {
  const status=ref(''),details=ref('');
  let disposed=false,items=[],series=null,pairs=[],coverage=null,hoveredPairId=null;
  function clear() {
    if(series)items.forEach(({primitive})=>series.detachPrimitive(primitive));
    items=[];
    details.value='';
  }
  function draw() {
    const c=context();clear();series=c.series;
    const pins=c.pinnedSnapshots??[];
    const combined=[...new Map([...pins.map(p=>p.pair),...pairs,...(c.hoveredPin?[c.hoveredPin.pair]:[])].map(p=>[p.id,p])).values()];
    if(!disposed&&series&&(c.enabled||pins.length||c.hoveredPin))items=renderDoubleOrderBlocks(series,combined,c.candles,c.evaluatedAt,
      {selectedPairId:c.hoveredPin?.pair.id??hoveredPairId,pinnedPairIds:new Set(pins.map(p=>p.pair.id)),pairEvaluatedAt:new Map(c.hoveredPin?[[c.hoveredPin.pair.id,Math.min(c.evaluatedAt,c.hoveredPin.evaluatedAt)]]:[])});
    if(c.hoveredPin)details.value='Pin-Snapshot · '+doubleOrderBlockDetails(c.hoveredPin.pair,Math.min(c.evaluatedAt,c.hoveredPin.evaluatedAt),c.visibleRange);
  }
  // Paare aus der Struktur-2.0-Kette (kettenVerlauf.dobStand im Ketten-Worker, usePriceChartStructure2.dobs): dieselben DOB-Ereignisse
  // wie Lauf und Watcher. Eine Sicht von einem späteren Stand (Replay-Rücksprung) bleibt weg, bis die neue da ist.
  function refresh() {
    const c=context();
    if(disposed)return;
    if(!c.series||!c.candles.length||!Number.isFinite(c.evaluatedAt)){pairs=[];coverage=null;clear();status.value='';return;}
    if(!c.enabled){pairs=[];draw();status.value=c.pinnedSnapshots?.length?'DOB: eingefrorene Pin-Snapshots.':'';return;}
    if(c.kettenDobs?.fehler){pairs=[];status.value=`DOB: ${c.kettenDobs.fehler}`;draw();return;}
    const d=c.kettenDobs,passt=d&&d.asOf<=c.evaluatedAt;
    pairs=passt?d.pairs:[];
    if(passt){
      coverage=d.coverage;
      const ab=b=>b.count?'ab '+formatDatedTime(b.from):'fehlt';
      status.value=`DOB: ${pairs.length} bestätigt im Ausschnitt. M5 ${ab(d.coverage.m5)} · M1 ${ab(d.coverage.m1)}`;
    } else status.value='DOB: Struktur-Kette mit M1 laden …';
    draw();
  }
  const stopPins=watch(()=>[context().pinnedSnapshots,context().hoveredPin],()=>{draw();},{deep:true});
  function dispose(){disposed=true;stopPins();clear();series=null;}
  function hit(point){return point?hitDoubleOrderBlock(items,point.x,point.y):null;}
  function hover(point){
    const pair=hit(point),c=context();
    if(hoveredPairId!==(pair?.id??null)){hoveredPairId=pair?.id??null;draw();}
    details.value=doubleOrderBlockDetails(pair,c.evaluatedAt,c.visibleRange);
  }
  function pinCandidates(x,y,radius){const c=context();return collectDoubleOrderBlockPins(items,x,y,
    {...c,coverage:coverage??c.pinnedSnapshots?.[0]?.coverage},radius);}
  function hasPinCandidate(x,y,radius=40){return items.some(i=>i.primitive.distanceTo(x,y)<=radius);}
  return {status,details,refresh,dispose,hit,hover,pinCandidates,hasPinCandidate};
}
