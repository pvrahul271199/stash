'use client';
import { inr1 } from '@/lib/format';

export interface LeftBreakdown {
  planAmount: number;
  spent: number;
  lent: number;
  paidBack: number;
  income: number;
  /** What is left (negative = over). */
  left: number;
}

/** "How left is worked out": the month's money, minus spends and lends, plus paybacks and extra income. Shared by Insights and History. */
export function LeftBreakdownSheet({ b, onClose }: { b: LeftBreakdown; onClose: () => void }) {
  const round = (n: number) => Math.round(n * 100) / 100;
  const other = round(b.left - (b.planAmount - b.spent - b.lent + b.paidBack + b.income));
  return (
    <div className="plan-fade absolute inset-0 z-[50] flex items-end bg-ink/40" role="presentation" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="How left is worked out" onClick={(e) => e.stopPropagation()}
        className="plan-up w-full rounded-t-[24px] bg-white px-6 pt-3" style={{ paddingBottom: 'calc(var(--safe-bottom) + 10px)' }}>
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line" />
        <div className="flex items-center justify-between">
          <h2 className="font-display text-[20px] font-semibold text-ink">How left is worked out</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-8 min-h-0 w-8 items-center justify-center text-[20px] leading-none text-faint">×</button>
        </div>
        <div className="mt-3">
          {([
            ['To live on', b.planAmount, '', 'ink', true],
            ['Spent', b.spent, '− ', 'ink', true],
            ['Lent this month', b.lent, '− ', 'warm', b.lent > 0],
            ['Paid back this month', b.paidBack, '+ ', 'good', b.paidBack > 0],
            ['Extra income', b.income, '+ ', 'good', b.income > 0],
            ['Other adjustments', Math.abs(other), other < 0 ? '− ' : '+ ', 'ink', Math.abs(other) >= 0.5],
          ] as const).filter((r) => r[4]).map(([label, v, sign, tone]) => (
            <div key={label} className="flex items-baseline justify-between py-2 text-[14px]">
              <span className="text-soft">{label}</span>
              <span className={`num ${tone === 'warm' ? 'text-warm' : tone === 'good' ? 'text-good' : 'text-ink'}`}>{sign}{inr1(v)}</span>
            </div>
          ))}
          <div className="my-1 border-t-[1.5px] border-dashed border-line" />
          <div className="flex items-baseline justify-between py-2 text-[16px] font-semibold">
            <span className="text-ink">{b.left < 0 ? 'Over by' : 'Left'}</span>
            <span className={`num ${b.left < 0 ? 'text-bad' : 'text-ink'}`}>{inr1(Math.abs(b.left))}</span>
          </div>
          <p className="mt-1 text-[12px] leading-relaxed text-faint">Money you lend is set aside from this month when you lend it. It comes back in the month it is paid back.</p>
        </div>
      </div>
    </div>
  );
}
