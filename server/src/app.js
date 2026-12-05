import express from 'express';
import cors from 'cors';
import { toCsv, parseCsv } from './csv.js';

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const pad = (n) => String(n).padStart(2, '0');

function validate(body) {
  const { type, amount, category, note = '', date } = body ?? {};
  if (type !== 'income' && type !== 'expense') return 'type must be income or expense';
  const n = Number(amount);
  if (!Number.isFinite(n) || n <= 0) return 'amount must be a positive number';
  if (typeof category !== 'string' || !category.trim()) return 'category is required';
  if (typeof date !== 'string' || !DATE_RE.test(date)) return 'date must be YYYY-MM-DD';
  return { type, amount: n, category: category.trim(), note: String(note).slice(0, 200), date };
}

const dupKey = (r) => [r.date, r.type, r.category, Number(r.amount), r.note ?? ''].join('|');

const shiftMonth = (m, delta) => {
  const [y, mo] = m.split('-').map(Number);
  const d = new Date(Date.UTC(y, mo - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
};

export function createApp(db) {
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use(express.text({ type: 'text/csv', limit: '2mb' }));

  const month = (req, res, name = 'month') => {
    const m = req.query[name];
    if (typeof m !== 'string' || !MONTH_RE.test(m)) {
      res.status(400).json({ error: `${name} must be YYYY-MM` });
      return null;
    }
    return m;
  };

  const insert = db.prepare(
    'INSERT INTO transactions (type, amount, category, note, date) VALUES (?, ?, ?, ?, ?)'
  );

  const inTransaction = (fn) => {
    db.exec('BEGIN');
    try {
      const out = fn();
      db.exec('COMMIT');
      return out;
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  };

  app.get('/api/health', (_req, res) => res.json({ ok: true }));

  /* ---------- transactions ---------- */

  app.get('/api/transactions', (req, res) => {
    const m = month(req, res);
    if (!m) return;
    res.json(
      db.prepare('SELECT * FROM transactions WHERE substr(date,1,7) = ? ORDER BY date DESC, id DESC').all(m)
    );
  });

  app.post('/api/transactions', (req, res) => {
    const v = validate(req.body);
    if (typeof v === 'string') return res.status(400).json({ error: v });
    const info = insert.run(v.type, v.amount, v.category, v.note, v.date);
    res.status(201).json({ id: Number(info.lastInsertRowid), ...v });
  });

  app.put('/api/transactions/:id', (req, res) => {
    const v = validate(req.body);
    if (typeof v === 'string') return res.status(400).json({ error: v });
    const id = Number(req.params.id);
    const info = db
      .prepare('UPDATE transactions SET type = ?, amount = ?, category = ?, note = ?, date = ? WHERE id = ?')
      .run(v.type, v.amount, v.category, v.note, v.date, id);
    if (info.changes === 0) return res.status(404).json({ error: 'not found' });
    res.json({ id, ...v });
  });

  app.delete('/api/transactions/:id', (req, res) => {
    const info = db.prepare('DELETE FROM transactions WHERE id = ?').run(Number(req.params.id));
    if (info.changes === 0) return res.status(404).json({ error: 'not found' });
    res.status(204).end();
  });

  /* ---------- summary & trend ---------- */

  app.get('/api/summary', (req, res) => {
    const m = month(req, res);
    if (!m) return;
    const rows = db
      .prepare(
        `SELECT type, category, SUM(amount) AS total
         FROM transactions WHERE substr(date,1,7) = ? GROUP BY type, category`
      )
      .all(m);
    const income = rows.filter((r) => r.type === 'income').reduce((s, r) => s + r.total, 0);
    const expense = rows.filter((r) => r.type === 'expense').reduce((s, r) => s + r.total, 0);
    const byCategory = rows
      .filter((r) => r.type === 'expense')
      .map((r) => ({ category: r.category, total: r.total }))
      .sort((a, b) => b.total - a.total);
    const b = db.prepare('SELECT amount FROM budgets WHERE month = ?').get(m);
    res.json({ month: m, income, expense, balance: income - expense, budget: b?.amount ?? null, byCategory });
  });

  app.get('/api/trend', (req, res) => {
    const to = month(req, res, 'to');
    if (!to) return;
    const count = Math.min(Math.max(Number(req.query.months) || 6, 1), 24);
    const months = Array.from({ length: count }, (_, i) => shiftMonth(to, i - (count - 1)));
    const rows = db
      .prepare(
        `SELECT substr(date,1,7) AS m, type, SUM(amount) AS total FROM transactions
         WHERE substr(date,1,7) BETWEEN ? AND ? GROUP BY m, type`
      )
      .all(months[0], to);
    res.json(
      months.map((m) => ({
        month: m,
        income: rows.find((r) => r.m === m && r.type === 'income')?.total ?? 0,
        expense: rows.find((r) => r.m === m && r.type === 'expense')?.total ?? 0,
      }))
    );
  });

  /* ---------- budgets ---------- */

  app.put('/api/budget', (req, res) => {
    const m = req.body?.month;
    const amount = Number(req.body?.amount);
    if (typeof m !== 'string' || !MONTH_RE.test(m)) return res.status(400).json({ error: 'month must be YYYY-MM' });
    if (!Number.isFinite(amount) || amount < 0) return res.status(400).json({ error: 'amount must be >= 0' });
    db.prepare(
      'INSERT INTO budgets (month, amount) VALUES (?, ?) ON CONFLICT(month) DO UPDATE SET amount = excluded.amount'
    ).run(m, amount);
    res.json({ month: m, amount });
  });

  app.get('/api/category-budgets', (_req, res) => {
    res.json(db.prepare('SELECT category, amount FROM category_budgets ORDER BY category').all());
  });

  app.put('/api/category-budgets', (req, res) => {
    const category = typeof req.body?.category === 'string' ? req.body.category.trim() : '';
    const amount = Number(req.body?.amount);
    if (!category) return res.status(400).json({ error: 'category is required' });
    if (!Number.isFinite(amount) || amount < 0) return res.status(400).json({ error: 'amount must be >= 0' });
    if (amount === 0) db.prepare('DELETE FROM category_budgets WHERE category = ?').run(category);
    else
      db.prepare(
        'INSERT INTO category_budgets (category, amount) VALUES (?, ?) ON CONFLICT(category) DO UPDATE SET amount = excluded.amount'
      ).run(category, amount);
    res.json({ category, amount });
  });

  /* ---------- recurring ---------- */

  app.get('/api/recurring', (_req, res) => {
    res.json(db.prepare('SELECT * FROM recurring ORDER BY day, id').all());
  });

  // Creates a monthly rule. The transaction itself is added separately by the
  // client, so the start month is marked as already applied.
  app.post('/api/recurring', (req, res) => {
    const v = validate(req.body);
    if (typeof v === 'string') return res.status(400).json({ error: v });
    const day = Math.min(Number(v.date.slice(8, 10)), 28);
    const start = v.date.slice(0, 7);
    const id = inTransaction(() => {
      const info = db
        .prepare('INSERT INTO recurring (type, amount, category, note, day, start_month) VALUES (?, ?, ?, ?, ?, ?)')
        .run(v.type, v.amount, v.category, v.note, day, start);
      db.prepare('INSERT INTO recurring_log (rule_id, month) VALUES (?, ?)').run(info.lastInsertRowid, start);
      return Number(info.lastInsertRowid);
    });
    res.status(201).json({ id, type: v.type, amount: v.amount, category: v.category, note: v.note, day, start_month: start });
  });

  app.delete('/api/recurring/:id', (req, res) => {
    const id = Number(req.params.id);
    const info = inTransaction(() => {
      db.prepare('DELETE FROM recurring_log WHERE rule_id = ?').run(id);
      return db.prepare('DELETE FROM recurring WHERE id = ?').run(id);
    });
    if (info.changes === 0) return res.status(404).json({ error: 'not found' });
    res.status(204).end();
  });

  app.post('/api/recurring/apply', (req, res) => {
    const m = req.body?.month;
    if (typeof m !== 'string' || !MONTH_RE.test(m)) return res.status(400).json({ error: 'month must be YYYY-MM' });
    const applied = inTransaction(() => {
      const rules = db
        .prepare(
          `SELECT * FROM recurring WHERE start_month <= ?
           AND id NOT IN (SELECT rule_id FROM recurring_log WHERE month = ?)`
        )
        .all(m, m);
      for (const r of rules) {
        insert.run(r.type, r.amount, r.category, r.note, `${m}-${pad(r.day)}`);
        db.prepare('INSERT INTO recurring_log (rule_id, month) VALUES (?, ?)').run(r.id, m);
      }
      return rules.length;
    });
    res.json({ applied });
  });

  /* ---------- CSV ---------- */

  app.get('/api/export.csv', (_req, res) => {
    const rows = db.prepare('SELECT * FROM transactions ORDER BY date, id').all();
    res.type('text/csv').set('Content-Disposition', 'attachment; filename="transactions.csv"').send(toCsv(rows));
  });

  const classify = (text) => {
    const existing = new Set(db.prepare('SELECT date, type, category, amount, note FROM transactions').all().map(dupKey));
    const valid = [];
    const duplicates = [];
    let invalid = 0;
    for (const row of parseCsv(text)) {
      const v = validate(row);
      if (typeof v === 'string') invalid++;
      else (existing.has(dupKey(v)) ? duplicates : valid).push(v);
    }
    return { valid, duplicates, invalid };
  };

  app.post('/api/import/preview', (req, res) => {
    if (typeof req.body !== 'string') return res.status(400).json({ error: 'send text/csv body' });
    const { valid, duplicates, invalid } = classify(req.body);
    res.json({
      total: valid.length + duplicates.length + invalid,
      newCount: valid.length,
      duplicateCount: duplicates.length,
      invalid,
      duplicates: duplicates.slice(0, 5),
    });
  });

  // mode=skip -> rows that already exist are skipped; anything else adds every valid row.
  app.post('/api/import', (req, res) => {
    if (typeof req.body !== 'string') return res.status(400).json({ error: 'send text/csv body' });
    const { valid, duplicates, invalid } = classify(req.body);
    const rows = req.query.mode === 'skip' ? valid : [...valid, ...duplicates];
    inTransaction(() => rows.forEach((v) => insert.run(v.type, v.amount, v.category, v.note, v.date)));
    res.json({
      imported: rows.length,
      skipped: invalid + (req.query.mode === 'skip' ? duplicates.length : 0),
    });
  });

  app.use((err, _req, res, _next) => {
    console.error(err);
    res.status(500).json({ error: 'internal error' });
  });

  return app;
}
