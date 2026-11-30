import { useRef, useState, type ReactNode } from 'react';
import type { Meta } from '@storybook/react-vite';
import { PrimaryButton, IconButton, BackIcon } from '@/components/ui/Button';
import { useDragScroll } from '@/components/ui/StartDateStrip';

/**
 * Onboarding "Start tracking from": five designs. Allowed days: 7 days back .. the 7th of next month.
 * Pretend today is Mon 30 Nov 2026 (the awkward case: 1 day left). A and C sit at the TOP of the page, B, D and E
 * sit BELOW the income input. Every design is interactive; none is wired into the app yet.
 */
const meta: Meta = { title: 'Start date (5 designs)', parameters: { layout: 'centered' } };
export default meta;

const phone = 'relative flex h-[780px] w-[390px] flex-col overflow-hidden rounded-phone border border-line bg-white shadow-sm';
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const TODAY = new Date(2026, 10, 30);
const addD = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const key = (d: Date) => d.toDateString();
const short = (d: Date) => `${d.getDate()} ${MON[d.getMonth()]}`;
const long = (d: Date) => `${WD[d.getDay()]}, ${d.getDate()} ${MON[d.getMonth()]}`;
const NEXT1 = new Date(2026, 11, 1);
const DAYS = Array.from({ length: 7 + 1 + 7 + 1 }, (_, i) => addD(TODAY, i - 7)).filter((d) => d <= new Date(2026, 11, 7));
const daysLeftFrom = (d: Date) => Math.round((new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime() - d.getTime()) / 864e5);

function useStart() {
  const [d, setD] = useState<Date>(TODAY);
  return { d, setD, isToday: key(d) === key(TODAY), isNext: key(d) === key(NEXT1) };
}

const Page = ({ top, below, note }: { top?: ReactNode; below?: ReactNode; note: string }) => (
  <div className="flex flex-col items-center gap-3">
    <div className={phone}>
      <div className="px-6 pt-4"><IconButton label="Back" className="-ml-3"><BackIcon /></IconButton></div>
      <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-4">
        {top}
        <h1 className="mt-3 text-[22px] font-semibold leading-snug text-ink">What lands in your account each month?</h1>
        <p className="mt-1.5 text-[14px] text-soft">Your take-home salary, after tax.</p>
        <div className="mt-4 flex items-baseline gap-2 border-b-2 border-ink pb-1.5">
          <span className="num text-[34px] text-faint">₹</span>
          <span className="num text-[34px] text-ink">60,000</span>
        </div>
        <p className="mt-2 text-[14px] text-soft">About <b className="num text-ink">₹60,000</b> a day to spend.</p>
        {below}
      </div>
      <div className="px-6 pb-6"><PrimaryButton>See my plan</PrimaryButton></div>
    </div>
    <p className="w-[390px] text-center text-[12px] text-soft">{note}</p>
  </div>
);

const Pick = ({ onPick }: { onPick: (d: Date) => void }) => (
  <button onClick={() => onPick(addD(TODAY, 3))} className="min-h-0 rounded-full bg-tint px-3.5 py-2 text-[13px] font-semibold text-ink">Pick a date</button>
);

/** A. TOP: one calm line above the headline, with a smart nudge when the month is nearly over. */
export const A_TopLine = () => {
  const s = useStart();
  return (
    <Page
      note="A · Top. A single line before anything else. Taps flip between today and next month; the nudge only shows near month-end."
      top={
        <div className="mt-1">
          <div className="flex items-center justify-between rounded-full bg-tint py-1.5 pl-4 pr-1.5">
            <p className="text-[13px] text-soft">Starts <b className="text-ink">{s.isToday ? 'today' : long(s.d)}</b></p>
            <div className="flex gap-1">
              <button onClick={() => s.setD(TODAY)} className={`min-h-0 rounded-full px-3 py-1.5 text-[12px] font-semibold ${s.isToday ? 'bg-ink text-white' : 'text-ink'}`}>Today</button>
              <button onClick={() => s.setD(NEXT1)} className={`min-h-0 rounded-full px-3 py-1.5 text-[12px] font-semibold ${s.isNext ? 'bg-ink text-white' : 'text-ink'}`}>1 Dec</button>
              <Pick onPick={s.setD} />
            </div>
          </div>
          {s.isToday && <p className="mt-2 px-1 text-[12px] text-warm">Only 1 day left this month. Start on 1 Dec for a full month?</p>}
        </div>
      }
    />
  );
};

/** B. BELOW the input: three option cards, each saying what you get. */
export const B_OptionCards = () => {
  const s = useStart();
  const opts: [string, string, string, boolean, () => void][] = [
    ['Today', short(TODAY), '1 day left', s.isToday, () => s.setD(TODAY)],
    ['Next month', '1 Dec', 'Full month', s.isNext, () => s.setD(NEXT1)],
    ['Pick a date', s.isToday || s.isNext ? '…' : short(s.d), 'Up to 7 Dec', !s.isToday && !s.isNext, () => s.setD(addD(TODAY, 3))],
  ];
  return (
    <Page
      note="B · Below the input. Three cards; each shows the day and how many days that month would cover."
      below={
        <section className="mt-5">
          <p className="text-[13px] font-semibold text-ink">Start tracking from</p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {opts.map(([t, d, sub, on, act]) => (
              <button key={t} onClick={act} className={`flex min-h-0 flex-col items-start rounded-[16px] border p-3 text-left ${on ? 'border-ink bg-ink text-white' : 'border-line bg-white text-ink'}`}>
                <span className={`text-[11px] font-medium ${on ? 'text-white/70' : 'text-soft'}`}>{t}</span>
                <span className="num mt-1 text-[18px] font-semibold">{d}</span>
                <span className={`mt-1 text-[11px] ${on ? 'text-white/70' : 'text-faint'}`}>{sub}</span>
              </button>
            ))}
          </div>
        </section>
      }
    />
  );
};

/** C. TOP: a month-aware banner. Appears only when few days are left, so most people never see a choice. */
export const C_SmartBanner = () => {
  const s = useStart();
  return (
    <Page
      note="C · Top. A banner that only exists near month-end. Mid-month users see nothing and start today."
      top={
        <div className="mt-1 rounded-[18px] border border-line bg-tint p-3.5">
          <p className="text-[13px] font-semibold text-ink">{s.isNext ? 'Your budget starts 1 Dec' : 'Only 1 day left in November'}</p>
          <p className="mt-0.5 text-[12px] text-soft">
            {s.isNext ? 'Spend freely till then; nothing is counted yet.' : 'A one-day month makes a tiny budget. Begin with December instead?'}
          </p>
          <div className="mt-2.5 flex gap-2">
            <button onClick={() => s.setD(NEXT1)} className={`min-h-0 rounded-full px-3.5 py-2 text-[12px] font-semibold ${s.isNext ? 'bg-ink text-white' : 'bg-white text-ink'}`}>Start 1 Dec</button>
            <button onClick={() => s.setD(TODAY)} className={`min-h-0 rounded-full px-3.5 py-2 text-[12px] font-semibold ${s.isToday ? 'bg-ink text-white' : 'bg-white text-ink'}`}>Start today</button>
            <button onClick={() => s.setD(addD(TODAY, 3))} className="min-h-0 rounded-full px-2 py-2 text-[12px] font-semibold text-soft">Other…</button>
          </div>
        </div>
      }
    />
  );
};

/** D. TOP, minimal: one quiet caption and a bare strip of days. Selected day is an ink circle; today has a dot. */
export const D_DateStrip = () => {
  const s = useStart();
  const months = Array.from(new Set(DAYS.map((d) => d.getMonth())));
  return (
    <Page
      note="D · Top, minimal. No boxes: just numbers. Ink circle = start day, dot = today, December is separated by its label."
      top={
        <section className="mt-1" aria-label="Start tracking from">
          <p className="text-[12px] text-soft">
            Starting <span className="font-semibold text-ink">{s.isToday ? 'today' : long(s.d)}</span>
          </p>
          <div className="-mx-6 mt-2 flex items-end gap-0.5 overflow-x-auto px-6 pb-1">
            {months.map((m) => (
              <div key={m} className="flex shrink-0 items-end gap-0.5">
                <span className="mb-2.5 mr-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-faint [writing-mode:vertical-rl] rotate-180">{MON[m]}</span>
                {DAYS.filter((d) => d.getMonth() === m).map((d) => {
                  const on = key(d) === key(s.d);
                  const isToday = key(d) === key(TODAY);
                  return (
                    <button key={key(d)} onClick={() => s.setD(d)} aria-pressed={on} aria-label={long(d)} className="flex min-h-0 w-9 shrink-0 flex-col items-center gap-0.5 py-1">
                      <span className="text-[9px] uppercase tracking-wide text-faint">{WD[d.getDay()].slice(0, 1)}</span>
                      <span className={`num flex h-8 w-8 items-center justify-center rounded-full text-[14px] ${on ? 'bg-ink font-semibold text-white' : 'text-ink'}`}>{d.getDate()}</span>
                      <span className={`h-1 w-1 rounded-full ${isToday ? (on ? 'bg-ink' : 'bg-soft') : 'bg-transparent'}`} />
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </section>
      }
    />
  );
};

/** E. BELOW: collapsed to one row; a bottom sheet holds the three radio rows. */
export const E_RowAndSheet = () => {
  const s = useStart();
  const [open, setOpen] = useState(false);
  const rows: [string, string, boolean, () => void][] = [
    ['Today', long(TODAY), s.isToday, () => s.setD(TODAY)],
    ['Start of next month', long(NEXT1), s.isNext, () => s.setD(NEXT1)],
    ['A date I choose', 'Up to 7 Dec', !s.isToday && !s.isNext, () => s.setD(addD(TODAY, 3))],
  ];
  return (
    <Page
      note="E · Below the input. Quiet row by default (most people never open it); the sheet has big radio rows."
      below={
        <>
          <button onClick={() => setOpen(true)} className="mt-5 flex min-h-0 w-full items-center justify-between rounded-note border border-line px-3.5 py-3.5 text-left">
            <span>
              <span className="block text-[13px] font-semibold text-ink">Start tracking from</span>
              <span className="mt-0.5 block text-[12px] text-soft">{s.isToday ? 'Today, ' : ''}{long(s.d)}</span>
            </span>
            <span className="rounded-full bg-tint px-3 py-1.5 text-[12px] font-semibold text-ink">Change</span>
          </button>
          {open && (
            <div className="absolute inset-0 z-10 flex items-end bg-ink/40" onClick={() => setOpen(false)}>
              <div className="w-full rounded-t-[24px] bg-white px-5 pb-6 pt-3" onClick={(e) => e.stopPropagation()}>
                <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-line" />
                <h2 className="text-[17px] font-semibold text-ink">Start tracking from</h2>
                <div className="mt-3 space-y-2">
                  {rows.map(([t, sub, on, act]) => (
                    <button key={t} onClick={() => { act(); if (t !== 'A date I choose') setOpen(false); }} className={`flex min-h-0 w-full items-center justify-between rounded-[16px] border px-4 py-3 text-left ${on ? 'border-ink bg-tint' : 'border-line'}`}>
                      <span><span className="block text-[14px] font-semibold text-ink">{t}</span><span className="block text-[12px] text-soft">{sub}</span></span>
                      <span className={`h-5 w-5 rounded-full border-2 ${on ? 'border-ink bg-ink shadow-[inset_0_0_0_3px_white]' : 'border-line'}`} />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      }
    />
  );
};

/* ---------- five more scrollable strips (all TOP, all minimal) ---------- */

const fade = 'pointer-events-none absolute inset-y-0 w-8 from-white to-transparent';
const Fades = () => (
  <>
    <span aria-hidden className={`${fade} left-0 bg-gradient-to-r`} />
    <span aria-hidden className={`${fade} right-0 bg-gradient-to-l`} />
  </>
);
const caption = (s: { isToday: boolean; d: Date }) => (s.isToday ? 'Starting today' : `Starting ${long(s.d)}`);

/** F. Underline: no circles, the chosen day gets a short ink bar. Today starts in the centre; no scrollbar; smooth. */
export const F_Underline = () => {
  const s = useStart();
  // put today in the middle of the strip the first time it shows
  const scroller = useRef<HTMLDivElement | null>(null);
  useDragScroll(scroller);
  const center = (el: HTMLDivElement | null) => {
    scroller.current = el;
    if (!el || el.dataset.init) return;
    el.dataset.init = '1';
    const t = el.querySelector<HTMLElement>('[data-today]');
    if (t) el.scrollLeft = t.offsetLeft - el.clientWidth / 2 + t.offsetWidth / 2;
  };
  return (
    <Page
      note="F · Today opens in the centre. Smooth scroll, snaps to each day, no scrollbar, faded edges. Tapping a day centres it."
      top={
        <section className="mt-1">
          <p className="text-[12px] text-soft">{caption(s)}</p>
          <div className="relative -mx-6 mt-1">
            <div
              ref={center}
              className="no-scrollbar flex cursor-grab select-none snap-x snap-proximity gap-1 overflow-x-auto scroll-smooth px-6 pb-1"
              style={{ WebkitOverflowScrolling: 'touch', overscrollBehaviorX: 'contain' }}
            >
              {DAYS.map((d) => {
                const on = key(d) === key(s.d);
                return (
                  <button
                    key={key(d)}
                    data-today={key(d) === key(TODAY) ? '' : undefined}
                    onClick={(e) => {
                      s.setD(d);
                      e.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
                    }}
                    aria-pressed={on}
                    className="flex min-h-0 w-11 shrink-0 snap-center flex-col items-center py-1.5"
                  >
                    <span className="text-[10px] text-faint">{d.getDate() === 1 ? MON[d.getMonth()] : WD[d.getDay()]}</span>
                    <span className={`num mt-0.5 text-[18px] ${on ? 'font-semibold text-ink' : 'text-soft'}`}>{d.getDate()}</span>
                    <span className={`mt-1 h-0.5 w-4 rounded-full transition-opacity ${on ? 'bg-ink' : 'bg-transparent'}`} />
                  </button>
                );
              })}
            </div>
            <Fades />
          </div>
        </section>
      }
    />
  );
};

/** G. Month headline: the big word changes as you pick, so crossing into December is unmissable. */
export const G_MonthHeadline = () => {
  const s = useStart();
  return (
    <Page
      note="G · A large month word above a bare strip. Pick a December day and the word flips to December."
      top={
        <section className="mt-1">
          <div className="flex items-baseline justify-between">
            <p className="text-[26px] font-semibold tracking-tight text-ink">{['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][s.d.getMonth()]}</p>
            <button onClick={() => s.setD(TODAY)} className="min-h-0 text-[12px] font-semibold text-soft">{s.isToday ? 'Today' : 'Back to today'}</button>
          </div>
          <div className="relative -mx-6 mt-2">
            <div className="flex gap-1.5 overflow-x-auto px-6 pb-1">
              {DAYS.map((d) => {
                const on = key(d) === key(s.d);
                return (
                  <button key={key(d)} onClick={() => s.setD(d)} aria-pressed={on} className={`num min-h-0 h-10 w-10 shrink-0 rounded-full text-[15px] ${on ? 'bg-ink font-semibold text-white' : d.getMonth() === 11 ? 'text-ink ring-1 ring-line' : 'text-soft'}`}>{d.getDate()}</button>
                );
              })}
            </div>
            <Fades />
          </div>
        </section>
      }
    />
  );
};

/** H. Text ticker: dates as plain words in a line, the chosen one bold with an underline. */
export const H_TextTicker = () => {
  const s = useStart();
  return (
    <Page
      note="H · Most minimal: a single line of text you scroll sideways. No shapes at all."
      top={
        <section className="mt-1">
          <p className="text-[12px] text-soft">Start tracking from</p>
          <div className="relative -mx-6 mt-1.5">
            <div className="flex gap-5 overflow-x-auto whitespace-nowrap px-6 pb-1">
              {DAYS.map((d) => {
                const on = key(d) === key(s.d);
                return (
                  <button key={key(d)} onClick={() => s.setD(d)} aria-pressed={on} className={`min-h-0 shrink-0 pb-1 text-[15px] ${on ? 'border-b-2 border-ink font-semibold text-ink' : 'border-b-2 border-transparent text-faint'}`}>
                    {key(d) === key(TODAY) ? 'Today' : d.getDate() === 1 ? '1 Dec' : `${WD[d.getDay()]} ${d.getDate()}`}
                  </button>
                );
              })}
            </div>
            <Fades />
          </div>
        </section>
      }
    />
  );
};

/** I. Centered picker: the chosen day always sits in the middle; scroll to change it (snaps, like a wheel). */
export const I_CenterWheel = () => {
  const s = useStart();
  const W = 52;
  return (
    <Page
      note="I · Drag the strip; whichever day lands in the centre ring is the start. Tapping a day also centres it."
      top={
        <section className="mt-1 text-center">
          <p className="text-[12px] text-soft">{caption(s)}</p>
          <div className="relative -mx-6 mt-1">
            <div
              className="flex snap-x snap-mandatory overflow-x-auto pb-1"
              style={{ paddingInline: `calc(50% - ${W / 2}px)`, scrollbarWidth: 'none' }}
              onScroll={(e) => {
                const i = Math.min(DAYS.length - 1, Math.max(0, Math.round(e.currentTarget.scrollLeft / W)));
                if (key(DAYS[i]) !== key(s.d)) s.setD(DAYS[i]);
              }}
              ref={(el) => { if (el && !el.dataset.init) { el.dataset.init = '1'; el.scrollLeft = 7 * W; } }}
            >
              {DAYS.map((d) => {
                const on = key(d) === key(s.d);
                return (
                  <button key={key(d)} onClick={(e) => e.currentTarget.scrollIntoView({ inline: 'center', behavior: 'smooth', block: 'nearest' })} className="flex min-h-0 shrink-0 snap-center flex-col items-center py-1" style={{ width: W }}>
                    <span className="text-[10px] text-faint">{WD[d.getDay()]}</span>
                    <span className={`num text-[20px] ${on ? 'font-semibold text-ink' : 'text-faint'}`}>{d.getDate()}</span>
                  </button>
                );
              })}
            </div>
            <span aria-hidden className="pointer-events-none absolute left-1/2 top-0 h-[54px] -translate-x-1/2 rounded-full border border-ink" style={{ width: 44 }} />
            <Fades />
          </div>
        </section>
      }
    />
  );
};

/** J. Shortcuts + strip: two tiny text shortcuts, then a compact scrolling strip for anything else. */
export const J_ShortcutsAndStrip = () => {
  const s = useStart();
  return (
    <Page
      note="J · For the common cases a single tap (Today / 1 Dec); the strip is there for a specific day."
      top={
        <section className="mt-1">
          <div className="flex items-center gap-4 text-[13px]">
            <span className="text-soft">Start</span>
            <button onClick={() => s.setD(TODAY)} className={`min-h-0 font-semibold ${s.isToday ? 'text-ink underline underline-offset-4' : 'text-faint'}`}>today</button>
            <button onClick={() => s.setD(NEXT1)} className={`min-h-0 font-semibold ${s.isNext ? 'text-ink underline underline-offset-4' : 'text-faint'}`}>1 Dec</button>
            <span className="ml-auto text-[12px] text-soft">{short(s.d)}</span>
          </div>
          <div className="relative -mx-6 mt-2">
            <div className="flex gap-1 overflow-x-auto px-6 pb-1">
              {DAYS.map((d) => {
                const on = key(d) === key(s.d);
                return (
                  <button key={key(d)} onClick={() => s.setD(d)} aria-pressed={on} className={`num min-h-0 h-8 w-8 shrink-0 rounded-[10px] text-[13px] ${on ? 'bg-ink font-semibold text-white' : 'bg-tint text-soft'}`}>{d.getDate()}</button>
                );
              })}
            </div>
            <Fades />
          </div>
        </section>
      }
    />
  );
};
