import type { ReactNode } from 'react';

interface KpiCardProps {
  label: string;
  value: string | number;
  subtext?: string;
  icon?: ReactNode;
  accent?: 'teal' | 'violet' | 'rose' | 'amber' | 'slate';
}

const ACCENT_CLASSES: Record<NonNullable<KpiCardProps['accent']>, string> = {
  teal: 'bg-teal-50 text-teal-700 border-teal-200/70',
  violet: 'bg-violet-50 text-violet-700 border-violet-200/70',
  rose: 'bg-rose-50 text-rose-700 border-rose-200/70',
  amber: 'bg-amber-50 text-amber-700 border-amber-200/70',
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
};

export function KpiCard({ label, value, subtext, icon, accent = 'teal' }: KpiCardProps) {
  return (
    <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs p-4 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{label}</p>
        <p className="text-2xl font-bold text-slate-900 mt-1 tracking-tight">{value}</p>
        {subtext && <p className="text-xs text-slate-500 mt-1">{subtext}</p>}
      </div>
      {icon && (
        <div className={`p-2.5 rounded-lg border shrink-0 ${ACCENT_CLASSES[accent]}`}>{icon}</div>
      )}
    </div>
  );
}

