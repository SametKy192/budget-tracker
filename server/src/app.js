import express from 'express';
import cors from 'cors';
import { toCsv, parseCsv } from './csv.js';

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function validate(body) {
  const { type, amount, category, note = '', date } = body ?? {};
  if (type !== 'income' && type !== 'expense') return 'type must be income or expense';
  const n = Number(amount);
  if (!Number.isFinite(n) || n <= 0) return 'amount must be a positive number';
  if (typeof category !== 'string' || !category.trim()) return 'category is required';
  if (typeof date !== 'string' || !DATE_RE.test(date)) return 'date must be YYYY-MM-DD';
  return { type, amount: n, category: category.trim(), note: String(note).slice(0, 200), date };
}

export function createApp(db) {
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use(express.text({ type: 'text/csv', limit: '2mb' }));

  const month = (req, res) => {
    const m = req.query.month;
    if (typeof m !== 'string' || !MONTH_RE.test(m)) {
      res.status(400).json({ error: 'month must be YYYY-MM' });
      return null;
    }
    return m;
  };

  const insert = db.prepare(
    'INSERT INTO transactions (type, amount, category, note, date) VALUES (?, ?, ?, ?, ?)'
  );

  app.get('/api/health', (_req, res) => res.json({ ok: true }));

  app.get('/api/transactions', (req, res) => {
    const m = month(req, res);
    if (!m) return;
    const rows = db
      .prepare("SELECT * FROM transactions WHERE substr(date,1,7) = ? ORDER BY date DESC, id DESC")
      .all(m);
    res.json(rows);
  });

  app.post('/api/transactions', (req, res) => {
    const v = validate(req.body);
    if (typeof v === 'string') return res.status(400).json({ error: v });
    const info = insert.run(v.type, v.amount, v.category, v.note, v.date);
    res.status(201).json({ id: Number(info.lastInsertRowid), ...v });
  });

  app.delete('/api/transactions/:id', (req, res) => {
    const info = db.prepare('DELETE FROM transactions WHERE id = ?').run(Number(req.params.id));
    if (info.changes === 0) return res.status(404).json({ error: 'not found' });
    res.status(204).end();
  });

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

  app.get('/api/export.csv', (_req, res) => {
    const rows = db.prepare('SELECT * FROM transactions ORDER BY date, id').all();
    res.type('text/csv').set('Content-Disposition', 'attachment; filename="transactions.csv"').send(toCsv(rows));
  });

  app.post('/api/import', (req, res) => {
    if (typeof req.body !== 'string') return res.status(400).json({ error: 'send text/csv body' });
    let imported = 0;
    let skipped = 0;
    db.exec('BEGIN');
    try {
      for (const row of parseCsv(req.body)) {
        const v = validate(row);
        if (typeof v === 'string') skipped++;
        else {
          insert.run(v.type, v.amount, v.category, v.note, v.date);
          imported++;
        }
      }
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
    res.json({ imported, skipped });
  });

  app.use((err, _req, res, _next) => {
    console.error(err);
    res.status(500).json({ error: 'internal error' });
  });

  return app;
}
