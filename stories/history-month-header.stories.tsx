import type { ReactNode } from 'react';
import type { Meta } from '@storybook/react-vite';

/**
 * History: the block above the calendar for a finished month. Same facts in all five: the month (October), what was spent
 * (₹26,801), what was left (₹34,199), plus optional extra income. Tapping the amount opens "How left is worked out".
 * Palette only: ink, soft, faint, line, tint, good, goodBg.
 */
const meta: Meta = { title: 'History: month header (5 designs)', parameters: { layout: 'centered' } };
export default meta;

const phone = 'relative flex h-[560px] w-[390px] flex-col overflow-hidden rounded-phone border border-line bg-white px-6 pt-5 shadow-sm';
const SPENT = 26801;
const LEFT = 34199;
const TOTAL = SPENT + LEFT;
const fmt = (n: number) => '₹' + n.toLocaleString('en-IN');
const Chevron = () => <span aria-hidden="true" className="text-[15px] leading-none text-faint">›</span>;

const MonthBar = () => (
  <div className="flex items-center justify-between">
    <button className="flex min-h-0 items-center gap-1 text-[20px] font-semibold text-ink">October 2026 <span className="text-[14px] text-faint">▾</span></button>
    <div className="flex gap-1 text-faint"><span className="px-2">‹</span><span className="px-2">›</span></div>
  </div>
);
const Calendar = () => (
  <div className="mt-4">
    <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-faint">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <span key={d}>{d}</span>)}</div>
    <div className="mt-1 grid grid-cols-7 gap-1.5">
      {Array.from({ length: 28 }, (_, i) => (
        <span key={i} className={`flex h-10 items-center justify-center rounded-full border text-[11px] text-ink ${i % 6 === 2 ? 'border-warm/40 bg-warmBg' : 'border-good/40 bg-goodBg/70'}`}>{i + 1}</span>
      ))}
    </div>
  </div>
);
const Screen = ({ children }: { children: ReactNode }) => (
  <div className={phone}>
    <MonthBar />
    {children}
    <Calendar />
  </div>
);

/** 1. Big number + teal pill (close to what is in the app, tidied). */
export const A_BigNumberPill = () => (
  <Screen>
    <button className="mt-4 flex min-h-0 w-full flex-col items-start text-left">
      <span className="flex items-center gap-1 text-[12px] font-medium text-soft">Spent in October <Chevron /></span>
      <span className="num mt-0.5 text-[34px] font-semibold leading-none text-ink">{fmt(SPENT)}</span>
    </button>
    <span className="num mt-2 w-fit rounded-full bg-goodBg px-2.5 py-1 text-[12px] font-medium text-good">{fmt(LEFT)} left</span>
  </Screen>
);

/** 2. Two stat tiles side by side: Spent | Left. */
export const B_TwoTiles = () => (
  <Screen>
    <button className="mt-4 grid w-full grid-cols-2 gap-2 text-left">
      <span className="rounded-[16px] bg-tint px-4 py-3">
        <span className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-soft">Spent <Chevron /></span>
        <span className="num mt-1 block text-[22px] font-semibold leading-none text-ink">{fmt(SPENT)}</span>
      </span>
      <span className="rounded-[16px] bg-goodBg px-4 py-3">
        <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-good">Left</span>
        <span className="num mt-1 block text-[22px] font-semibold leading-none text-good">{fmt(LEFT)}</span>
      </span>
    </button>
  </Screen>
);

/** 3. One progress bar: the month's money, spent part in ink, left part in teal. */
export const C_ProgressBar = () => (
  <Screen>
    <button className="mt-4 w-full text-left">
      <span className="flex items-baseline justify-between">
        <span className="num text-[28px] font-semibold leading-none text-ink">{fmt(SPENT)} <span className="text-[13px] font-medium text-soft">spent</span></span>
        <Chevron />
      </span>
      <span className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-line" aria-hidden="true">
        <span className="bg-ink" style={{ width: `${(SPENT / TOTAL) * 100}%` }} />
        <span className="bg-good/70" style={{ width: `${(LEFT / TOTAL) * 100}%` }} />
      </span>
      <span className="num mt-1.5 flex justify-between text-[12px] text-soft"><span>of {fmt(TOTAL)} to live on</span><span className="font-medium text-good">{fmt(LEFT)} left</span></span>
    </button>
  </Screen>
);

/** 4. A single sentence row: quiet, takes the least room. */
export const D_OneLine = () => (
  <Screen>
    <button className="mt-3 flex min-h-0 w-full items-center justify-between rounded-full border border-line px-4 py-2 text-left text-[13px] text-soft">
      <span><span className="num font-semibold text-ink">{fmt(SPENT)}</span> spent · <span className="num font-semibold text-good">{fmt(LEFT)}</span> left</span>
      <Chevron />
    </button>
  </Screen>
);

/** 5. Ring: share spent drawn as a ring, numbers beside it. */
export const E_RingBeside = () => {
  const C = 2 * Math.PI * 26;
  const pct = SPENT / TOTAL;
  return (
    <Screen>
      <button className="mt-4 flex w-full items-center gap-4 rounded-[20px] border border-line px-4 py-3 text-left">
        <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true" className="shrink-0">
          <circle cx="32" cy="32" r="26" fill="none" stroke="#E3F3F1" strokeWidth="8" />
          <circle cx="32" cy="32" r="26" fill="none" stroke="#1E1B4B" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${pct * C} ${C}`} transform="rotate(-90 32 32)" />
          <text x="32" y="36" textAnchor="middle" className="num" fontSize="13" fontWeight="600" fill="#1E1B4B">{Math.round(pct * 100)}%</text>
        </svg>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1 text-[12px] font-medium text-soft">Spent in October <Chevron /></span>
          <span className="num block text-[26px] font-semibold leading-tight text-ink">{fmt(SPENT)}</span>
          <span className="num text-[12px] font-medium text-good">{fmt(LEFT)} left</span>
        </span>
      </button>
    </Screen>
  );
};
