const COLORS = ['#6366f1', '#f59e0b', '#10b981', '#ef4444', '#06b6d4', '#ec4899', '#84cc16', '#8b5cf6'];

export const colorAt = (i) => COLORS[i % COLORS.length];

export default function Donut({ data }) {
  const total = data.reduce((s, d) => s + d.total, 0);
  const r = 40;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <svg viewBox="0 0 100 100" className="donut" role="img">
      <circle cx="50" cy="50" r={r} fill="none" stroke="var(--track)" strokeWidth="14" />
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
              strokeWidth="14"
              strokeDasharray={`${len} ${c - len}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 50 50)"
            />
          );
          offset += len;
          return el;
        })}
    </svg>
  );
}
