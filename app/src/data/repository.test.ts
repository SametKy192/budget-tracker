import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseAppData } from './repository.ts';
import { buildDemoData, buildEmptyData } from './seed.ts';

const clone = () => JSON.parse(JSON.stringify(buildDemoData()));

test('demo and empty data survive a JSON round trip unchanged', () => {
  for (const d of [buildDemoData(), buildEmptyData('dark')]) {
    assert.deepEqual(parseAppData(JSON.stringify(d)), d);
  }
});

test('rejects non-JSON and non-objects', () => {
  for (const s of ['', 'not json', 'null', '[]', '42', '"x"']) assert.throws(() => parseAppData(s), /geçerli/);
});

test('rejects wrongly typed records', () => {
  const mutate: Array<(d: any) => void> = [
    (d) => { d.transactions[0].amountKurus = '100'; },
    (d) => { d.transactions[0].amountKurus = -5; },
    (d) => { d.transactions[0].amountKurus = 1.5; },
    (d) => { d.transactions[0].type = 'transfer'; },
    (d) => { d.transactions[0].date = '2026-13-45'; },
    (d) => { d.transactions[0].paymentMethod = 'bitcoin'; },
    (d) => { d.transactions[0].note = 'x'.repeat(5000); },
    (d) => { d.transactions[0] = null; },
    (d) => { d.categories[0].color = 'url(javascript:alert(1))'; },
    (d) => { d.budgets[0].month = '2026-1'; },
    (d) => { d.settings.theme = 'neon'; },
    (d) => { d.goals = {}; },
  ];
  for (const m of mutate) {
    const d = clone();
    m(d);
    assert.throws(() => parseAppData(JSON.stringify(d)), /geçerli/);
  }
});

test('drops unknown keys, including prototype pollution attempts', () => {
  const d = clone();
  d.transactions[0].evil = '<img src=x onerror=alert(1)>';
  d.extra = { a: 1 };
  const json = JSON.stringify(d).replace('"extra"', '"__proto__"');
  const out = parseAppData(json) as any;
  assert.equal(out.transactions[0].evil, undefined);
  assert.equal(out.extra, undefined);
  assert.equal(({} as any).a, undefined);
});
