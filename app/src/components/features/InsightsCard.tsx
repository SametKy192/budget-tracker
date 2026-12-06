import { CircleAlert, CircleCheck, Info, TriangleAlert, type LucideIcon } from 'lucide-react';
import type { Insight, InsightTone } from '../../lib/insights.ts';
import { Card, CardHeader, cx } from '../ui/primitives.tsx';

const TONE: Record<InsightTone, { icon: LucideIcon; color: string; label: string }> = {
  bad: { icon: CircleAlert, color: 'text-expense', label: 'Uyarı' },
  warn: { icon: TriangleAlert, color: 'text-warn', label: 'Dikkat' },
  info: { icon: Info, color: 'text-muted', label: 'Bilgi' },
  good: { icon: CircleCheck, color: 'text-income', label: 'İyi gidiyor' },
};

export function InsightsCard({ insights }: { insights: Insight[] }) {
  return (
    <Card aria-labelledby="insights-title">
      <CardHeader id="insights-title" title="Öngörüler" />
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {insights.map((i) => {
          const { icon: Icon, color, label } = TONE[i.tone];
          return (
            <li key={i.id} className="flex items-start gap-3 rounded-ctl bg-subtle p-3">
              <Icon size={18} aria-hidden="true" className={cx('mt-0.5 shrink-0', color)} />
              <div className="min-w-0">
                <p className="font-medium">
                  <span className="sr-only">{label}: </span>
                  {i.title}
                </p>
                <p className="mt-0.5 text-xs text-muted">{i.text}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
