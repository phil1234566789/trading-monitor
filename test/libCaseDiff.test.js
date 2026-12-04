import { expect, it } from 'vitest';
import { caseDiff } from '../src/libCaseDiff.js';

it('nennt nur abweichende Felder, fehlende und zusätzliche Einträge', () => {
  const soll = [{ dir: 1, price: 20 }, { dir: -1, price: 17 }];
  expect(caseDiff(soll, [{ dir: 1, price: 21 }])).toEqual(['#1: price Soll 20 · Ist 21', '#2 fehlt: {"dir":-1,"price":17}']);
  expect(caseDiff([], [{ dir: 1 }])).toEqual(['#1 zusätzlich: {"dir":1}']);
  expect(caseDiff(['bull', null], ['bull', 'bear'])).toEqual(['#2: Soll null · Ist "bear"']);
});

it('Einzelwerte und Formatierung der Seite', () => {
  expect(caseDiff('bull', null)).toEqual(['Soll "bull" · Ist null']);
  const show = (v) => JSON.stringify(v, (k, x) => (k === 'time' ? `t${x}` : x));
  expect(caseDiff([{ time: 1 }], [{ time: 2 }], show)).toEqual(['#1: time Soll "t1" · Ist "t2"']);
});
