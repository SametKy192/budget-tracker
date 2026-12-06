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

test('a backup from before accounts existed moves to one default account', () => {
  const d = clone();
  delete d.accounts;
  delete d.transfers;
  delete d.settings.rates;
  for (const t of d.transactions) delete t.accountId;
  const out = parseAppData(JSON.stringify(d));
  assert.equal(out.accounts.length, 1);
  assert.deepEqual(out.transfers, []);
  assert.ok(out.transactions.every((t) => t.accountId === out.accounts[0].id));
  assert.ok(out.settings.rates.USD > 0 && out.settings.rates.EUR > 0);
});

test('an unknown account id on a transaction falls back to the first account', () => {
  const d = clone();
  d.transactions[0].accountId = 'does-not-exist';
  assert.equal(parseAppData(JSON.stringify(d)).transactions[0].accountId, d.accounts[0].id);
});

test('rejects broken accounts, transfers and rates', () => {
  const mutate: Array<(d: any) => void> = [
    (d) => { d.accounts = []; },
    (d) => { d.accounts[1].id = d.accounts[0].id; },
    (d) => { d.accounts[0].currency = 'BTC'; },
    (d) => { d.accounts[0].openingMinor = 1.5; },
    (d) => { d.transfers[0].toId = d.transfers[0].fromId; },
    (d) => { d.transfers[0].toId = 'nope'; },
    (d) => { d.transfers[0].fromMinor = 0; },
    (d) => { d.settings.rates.USD = -3; },
    (d) => { d.settings.rates.EUR = 'x'; },
    (d) => { d.transactions[0].foreignMinor = -1; },
  ];
  for (const m of mutate) {
    const d = clone();
    m(d);
    assert.throws(() => parseAppData(JSON.stringify(d)), /geçerli/);
  }
});
