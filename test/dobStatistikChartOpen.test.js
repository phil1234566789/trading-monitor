import {expect,it} from 'vitest';
import {readFileSync} from 'node:fs';

// „Im Chart“ mit 'noopener' ließ den Chart-Tab schwarz (in Philips Chrome reproduziert, ohne Flag sauber).
it('opens the DOB chart tab without noopener',()=>{
  const src=readFileSync(new URL('../src/views/DobStatistik.vue',import.meta.url),'utf8');
  const call=src.match(/window\.open\(router\.resolve\(dobChartLink\(t\)\)\.href[^;]*;/)?.[0];
  expect(call).toBeTruthy();
  expect(call).not.toMatch(/noopener/);
});
