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

export const api = {
  list: (month) => req(`/transactions?month=${month}`),
  summary: (month) => req(`/summary?month=${month}`),
  add: (tx) => req('/transactions', json('POST', tx)),
  remove: (id) => req(`/transactions/${id}`, { method: 'DELETE' }),
  setBudget: (month, amount) => req('/budget', json('PUT', { month, amount })),
  importCsv: (text) => req('/import', { method: 'POST', headers: { 'Content-Type': 'text/csv' }, body: text }),
};
