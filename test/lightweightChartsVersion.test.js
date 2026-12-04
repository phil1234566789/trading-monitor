import {expect,it} from 'vitest';
import {readFileSync} from 'node:fs';

// lightweight-charts 5.2.0 leerte die Zeitachse, wenn die EMA-Linien erst leer und dann mit denselben
// Zeitpunkten wie die Kerzen gesetzt wurden und danach die Kerzen erneut kamen: Chart schwarz, Achsen da.
// Ab 5.3.0 behoben; Rückfall auf <5.3 würde den DOB-Chart-Tab wieder schwarz machen.
it('uses a lightweight-charts version without the empty-time-scale bug',()=>{
  const {version}=JSON.parse(readFileSync(new URL('../node_modules/lightweight-charts/package.json',import.meta.url),'utf8'));
  const [major,minor]=version.split('.').map(Number);
  expect(major>5||(major===5&&minor>=3)).toBe(true);
});
