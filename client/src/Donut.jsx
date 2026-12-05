export const COLORS = ['#6366f1', '#f59e0b', '#10b981', '#ef4444', '#06b6d4', '#ec4899', '#84cc16', '#8b5cf6'];

export const colorAt = (i) => COLORS[i % COLORS.length];

export default function Donut({ data, label, value }) {
  const total = data.reduce((s, d) => s + d.total, 0);
  const r = 38;
  const c = 2 * Math.PI * r;
  const gap = data.length > 1 ? 1.2 : 0;
  let offset = 0;
  return (
    <svg viewBox="0 0 100 100" className="donut" role="img" aria-label={label}>
      <circle cx="50" cy="50" r={r} fill="none" stroke="var(--track)" strokeWidth="12" />
      {total > 0 &&
        data.map((d, i) => {
          const len = (d.total / total) * c;
          const el = (
            <circle
              key={d.category}
              cx="50"
              cy="50"
              r={r}
              fill="none"
              stroke={colorAt(i)}
              strokeWidth="12"
              strokeDasharray={`${Math.max(len - gap, 0.1)} ${c - Math.max(len - gap, 0.1)}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 50 50)"
            />
          );
          offset += len;
          return el;
        })}
      <text x="50" y="46" textAnchor="middle" className="donut-label">{label}</text>
      <text x="50" y="60" textAnchor="middle" className="donut-value">{value}</text>
    </svg>
  );
}
