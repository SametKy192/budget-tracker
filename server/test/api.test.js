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

const send = (method, path, body, type = 'application/json') =>
  fetch(base + path, {
    method,
    headers: body === undefined ? {} : { 'Content-Type': type },
    body: body === undefined ? undefined : type === 'application/json' ? JSON.stringify(body) : body,
  });
const post = (path, body, type) => send('POST', path, body, type);
const get = async (path) => (await fetch(base + path)).json();

test('rejects invalid transaction', async () => {
  const r = await post('/api/transactions', { type: 'x', amount: -1 });
  assert.equal(r.status, 400);
});

test('create, list and summarize', async () => {
  await post('/api/transactions', { type: 'income', amount: 1000, category: 'salary', date: '2026-03-01' });
  await post('/api/transactions', { type: 'expense', amount: 250, category: 'food', date: '2026-03-05' });
  await post('/api/transactions', { type: 'expense', amount: 100, category: 'rent', date: '2026-04-01' });
  await send('PUT', '/api/budget', { month: '2026-03', amount: 500 });

  assert.equal((await get('/api/transactions?month=2026-03')).length, 2);

  const s = await get('/api/summary?month=2026-03');
  assert.equal(s.income, 1000);
  assert.equal(s.expense, 250);
  assert.equal(s.balance, 750);
  assert.equal(s.budget, 500);
  assert.deepEqual(s.byCategory, [{ category: 'food', total: 250 }]);
});

test('update a transaction', async () => {
  const { id } = await (await post('/api/transactions', { type: 'expense', amount: 10, category: 'tea', date: '2026-06-01' })).json();
  const r = await send('PUT', `/api/transactions/${id}`, { type: 'expense', amount: 15, category: 'coffee', note: 'x', date: '2026-06-02' });
  assert.equal(r.status, 200);
  const [row] = await get('/api/transactions?month=2026-06');
  assert.deepEqual([row.amount, row.category, row.date], [15, 'coffee', '2026-06-02']);
  assert.equal((await send('PUT', '/api/transactions/9999', { type: 'expense', amount: 1, category: 'a', date: '2026-06-01' })).status, 404);
  assert.equal((await send('PUT', `/api/transactions/${id}`, { type: 'expense', amount: 0, category: 'a', date: '2026-06-01' })).status, 400);
});

test('delete returns 404 for unknown id', async () => {
  assert.equal((await send('DELETE', '/api/transactions/9999')).status, 404);
});

test('csv export then import round-trips', async () => {
  await post('/api/transactions', { type: 'expense', amount: 12.5, category: 'cafe, "bar"', note: 'a,b', date: '2026-05-02' });
  const csv = await (await fetch(base + '/api/export.csv')).text();
  assert.match(csv, /"cafe, ""bar"""/);
  const r = await (await post('/api/import', csv, 'text/csv')).json();
  assert.ok(r.imported >= 1);
  assert.equal(r.skipped, 0);
});

test('import preview finds duplicates and skip mode avoids them', async () => {
  const csv = 'date,type,category,amount,note\n2027-01-05,expense,Market,100,\n2027-01-06,income,Maaş,500,\nbad,row,,,\n';
  const first = await (await post('/api/import/preview', csv, 'text/csv')).json();
  assert.deepEqual([first.newCount, first.duplicateCount, first.invalid], [2, 0, 1]);

  await post('/api/import?mode=skip', csv, 'text/csv');
  const again = await (await post('/api/import/preview', csv, 'text/csv')).json();
  assert.deepEqual([again.newCount, again.duplicateCount], [0, 2]);
  assert.equal(again.duplicates.length, 2);

  const skipped = await (await post('/api/import?mode=skip', csv, 'text/csv')).json();
  assert.equal(skipped.imported, 0);
  assert.equal((await get('/api/transactions?month=2027-01')).length, 2);

  const all = await (await post('/api/import', csv, 'text/csv')).json();
  assert.equal(all.imported, 2);
});

test('trend returns six months with zero fill', async () => {
  await post('/api/transactions', { type: 'expense', amount: 40, category: 'x', date: '2030-02-10' });
  const t = await get('/api/trend?to=2030-04&months=6');
  assert.equal(t.length, 6);
  assert.equal(t[0].month, '2029-11');
  assert.equal(t[5].month, '2030-04');
  assert.equal(t.find((x) => x.month === '2030-02').expense, 40);
  assert.equal(t[0].income, 0);
});

test('category budgets can be set and cleared', async () => {
  await send('PUT', '/api/category-budgets', { category: 'food', amount: 400 });
  assert.deepEqual(await get('/api/category-budgets'), [{ category: 'food', amount: 400 }]);
  await send('PUT', '/api/category-budgets', { category: 'food', amount: 0 });
  assert.deepEqual(await get('/api/category-budgets'), []);
});

test('recurring rule applies once per later month', async () => {
  const rule = await (await post('/api/recurring', { type: 'expense', amount: 99, category: 'Netflix', date: '2026-08-31' })).json();
  assert.equal(rule.day, 28);
  assert.equal((await (await post('/api/recurring/apply', { month: '2026-08' })).json()).applied, 0);
  assert.equal((await (await post('/api/recurring/apply', { month: '2026-09' })).json()).applied, 1);
  assert.equal((await (await post('/api/recurring/apply', { month: '2026-09' })).json()).applied, 0);
  const [row] = await get('/api/transactions?month=2026-09');
  assert.deepEqual([row.category, row.date], ['Netflix', '2026-09-28']);
  assert.equal((await send('DELETE', `/api/recurring/${rule.id}`)).status, 204);
  assert.equal((await (await post('/api/recurring/apply', { month: '2026-10' })).json()).applied, 0);
});
