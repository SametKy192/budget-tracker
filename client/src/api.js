async function req(path, opts) {
  const r = await fetch('/api' + path, opts);
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || r.statusText);
  return r.status === 204 ? null : r.json();
}
const json = (method, body) => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});
const csv = (text) => ({ method: 'POST', headers: { 'Content-Type': 'text/csv' }, body: text });

export const api = {
  list: (month) => req(`/transactions?month=${month}`),
  summary: (month) => req(`/summary?month=${month}`),
  trend: (to, months = 6) => req(`/trend?to=${to}&months=${months}`),
  add: (tx) => req('/transactions', json('POST', tx)),
  update: (id, tx) => req(`/transactions/${id}`, json('PUT', tx)),
  remove: (id) => req(`/transactions/${id}`, { method: 'DELETE' }),
  setBudget: (month, amount) => req('/budget', json('PUT', { month, amount })),
  categoryBudgets: () => req('/category-budgets'),
  setCategoryBudget: (category, amount) => req('/category-budgets', json('PUT', { category, amount })),
  recurring: () => req('/recurring'),
  addRecurring: (tx) => req('/recurring', json('POST', tx)),
  removeRecurring: (id) => req(`/recurring/${id}`, { method: 'DELETE' }),
  applyRecurring: (month) => req('/recurring/apply', json('POST', { month })),
  importPreview: (text) => req('/import/preview', csv(text)),
  importCsv: (text, mode = 'all') => req(`/import?mode=${mode}`, csv(text)),
};
