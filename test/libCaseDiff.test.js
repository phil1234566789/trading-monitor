import { expect, it } from 'vitest';
import { caseDiff } from '../src/libCaseDiff.js';

it('nennt nur abweichende Felder, fehlende und zusätzliche Einträge', () => {
  const ist = [{ dir: 1, price: 20 }, { dir: -1, price: 17 }];
  expect(caseDiff(ist, [{ dir: 1, price: 21 }])).toEqual(['#1: price IST 20 · SOLL 21', '#2 fehlt: {"dir":-1,"price":17}']);
  expect(caseDiff([], [{ dir: 1 }])).toEqual(['#1 zusätzlich: {"dir":1}']);
  expect(caseDiff(['bull', null], ['bull', 'bear'])).toEqual(['#2: IST null · SOLL "bear"']);
});

it('Einzelwerte und Formatierung der Seite', () => {
  expect(caseDiff('bull', null)).toEqual(['IST "bull" · SOLL null']);
  const show = (v) => JSON.stringify(v, (k, x) => (k === 'time' ? `t${x}` : x));
  expect(caseDiff([{ time: 1 }], [{ time: 2 }], show)).toEqual(['#1: time IST "t1" · SOLL "t2"']);
});
