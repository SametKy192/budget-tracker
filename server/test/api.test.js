import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../src/db.js';
import { createApp } from '../src/app.js';

let server;
let base;

before(async () => {
  server = createApp(openDb()).listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const post = (path, body, type = 'application/json') =>
  fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': type },
    body: type === 'application/json' ? JSON.stringify(body) : body,
  });

test('rejects invalid transaction', async () => {
  const r = await post('/api/transactions', { type: 'x', amount: -1 });
  assert.equal(r.status, 400);
});

test('create, list and summarize', async () => {
  await post('/api/transactions', { type: 'income', amount: 1000, category: 'salary', date: '2026-03-01' });
  await post('/api/transactions', { type: 'expense', amount: 250, category: 'food', date: '2026-03-05' });
  await post('/api/transactions', { type: 'expense', amount: 100, category: 'rent', date: '2026-04-01' });
  await fetch(base + '/api/budget', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ month: '2026-03', amount: 500 }),
  });

  const list = await (await fetch(base + '/api/transactions?month=2026-03')).json();
  assert.equal(list.length, 2);

  const s = await (await fetch(base + '/api/summary?month=2026-03')).json();
  assert.equal(s.income, 1000);
  assert.equal(s.expense, 250);
  assert.equal(s.balance, 750);
  assert.equal(s.budget, 500);
  assert.deepEqual(s.byCategory, [{ category: 'food', total: 250 }]);
});

test('delete returns 404 for unknown id', async () => {
  const r = await fetch(base + '/api/transactions/9999', { method: 'DELETE' });
  assert.equal(r.status, 404);
});

test('csv export then import round-trips', async () => {
  await post('/api/transactions', { type: 'expense', amount: 12.5, category: 'cafe, "bar"', note: 'a,b', date: '2026-05-02' });
  const csv = await (await fetch(base + '/api/export.csv')).text();
  assert.match(csv, /"cafe, ""bar"""/);
  const r = await (await post('/api/import', csv, 'text/csv')).json();
  assert.ok(r.imported >= 1);
  assert.equal(r.skipped, 0);
});
