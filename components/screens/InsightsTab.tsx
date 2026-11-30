'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { roundMoney } from '@/lib/money';
import { DayChart, type ChartMode } from '../charts/DayChart';
import { CategoryList, Donut } from '../charts/Donut';
import { TimeOfDayChart, WeekdayChart } from '../charts/WeekdayTime';
import { Note } from '../ui/Chip';
import { dayRowsOf, useOccasions, useSavedFromLeftovers, useAllCycles, useCategories, useCycleEntries, useEvents, useIncomes, useLoans } from '@/db/queries';
import { incomeBetween } from '@/lib/income';
import type { Entry, Plan } from '@/db/schema';
import { AtAGlance } from './AtAGlance';
import { EditSpendSheet } from './EditSpendSheet';
import { EventsSection } from './EventsSection';
import { monthLabel, type DerivedCycle } from '@/lib/period';
import {
  MIN_CLOSED_DAYS,
  biggestSpends,
  buildDays,
  categoryColorMap,
  categoryTotals,
  eventTotals,
  fromSavingsTotal,
  mostFrequent,
  paymentTotals,
  summarize,
  timeBuckets,
  weekdayStats,
  type InsightCycle,
} from '@/lib/insights';
import { compactINR } from '@/lib/history';
import { dateOfDay, formatShort, formatWithWeekday } from '@/lib/dates';
import { inr1, num1 } from '@/lib/format';
import { useCurrency } from '@/lib/currency';
import { colors, categoryRamp } from '@/theme/tokens';
import { useUI } from '@/store/ui';
import { captureEvent } from '@/lib/analytics';
import { SwipeRow } from '../ui/SwipeRow';

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="mt-3">
      <div className="mb-3.5">
        <h2 className="text-section font-semibold text-ink">{title}</h2>
        {hint && <p className="mt-0.5 text-[13px] text-soft">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

const HOT = '#D98324';

type Level = 'good' | 'warn' | 'bad';

const LEVEL_DOT: Record<Level, string> = { good: 'bg-good', warn: 'bg-warm', bad: 'bg-bad' };

const INSIGHTS_SECS = ['Overview', 'Trend', 'Categories', 'Events'] as const;
type InsightsSec = (typeof INSIGHTS_SECS)[number];

export function InsightsTab({ cycle: current, plan }: { cycle: DerivedCycle | undefined; plan: Plan | undefined }) {
  const { currency } = useCurrency();
  // Insights are per month: this month by default, earlier months with the arrows.
  const allMonths = useAllCycles();
  const [monthId, setMonthId] = useState<string | null>(null);
  const months = allMonths && allMonths.length ? allMonths : current ? [current] : [];
  const monthIdx = Math.max(0, months.findIndex((c) => c.id === (monthId ?? current?.id)));
  const cycle = months[monthIdx] ?? current;
  const focus = useUI((s) => s.focusCategory);
  const toggleFocus = useUI((s) => s.toggleFocusCategory);
  const setFocus = useUI((s) => s.setFocusCategory);
  const [focusType, setFocusType] = useState<string | null>(null);
  const [focusEvent, setFocusEvent] = useState<string | null>(null);
  const [mode, setMode] = useState<ChartMode>('each');
  const [sec, setSec] = useState<InsightsSec>(() => {
    const want = useUI.getState().insightsSec;
    return (INSIGHTS_SECS as readonly string[]).includes(want ?? '') ? (want as InsightsSec) : 'Overview';
  });
  // Asked to open a section (a new occasion lands on Events): jump there, once.
  const wantSec = useUI((s) => s.insightsSec);
  const clearWantSec = useUI((s) => s.clearInsightsSec);
  useEffect(() => {
    if (!wantSec) return;
    if ((INSIGHTS_SECS as readonly string[]).includes(wantSec)) setSec(wantSec as InsightsSec);
    clearWantSec();
  }, [wantSec, clearWantSec]);
  const [editing, setEditing] = useState<Entry | null>(null);
  const occasions = useOccasions();
  const entries = useCycleEntries(cycle?.id);
  const rows = useMemo(() => (cycle ? dayRowsOf(cycle) : undefined), [cycle]);
  const cats = useCategories();
  const leftovers = useSavedFromLeftovers();
  const events = useEvents();
  const incomes = useIncomes() ?? [];
  const loans = useLoans() ?? [];
  const [showLeft, setShowLeft] = useState(false);

  // Clear sub-type selection whenever the parent category changes
  useEffect(() => {
    setFocusType(null);
  }, [focus]);

  const data = useMemo(() => {
    if (!cycle || !entries || !rows || !cats) return null;
    const ic: InsightCycle = cycle;
    const names = cats.map((c) => c.name);
    const colorOf = categoryColorMap(entries, names, categoryRamp);
    const activeFocus = focus && names.includes(focus) ? focus : null;
    // only events that have at least one spend logged in them (a defined but unused event is not shown)
    // plans (shopping lists) live in History > Plans, so they are not events here
    const planNames = new Set((occasions ?? []).map((o) => o.event.name));
    const evList = eventTotals(entries, events ?? [], activeFocus).filter((e) => e.count > 0 && !planNames.has(e.name));
    const eventNames = evList.map((e) => e.name);
    const activeEvent = focusEvent && eventNames.includes(focusEvent) ? focusEvent : null;
    const eventScopedEntries = activeEvent ? entries.filter((e) => e.event === activeEvent) : entries;
    const slices = categoryTotals(eventScopedEntries);
    const focusedSlice = activeFocus ? slices.find((s) => s.name === activeFocus) ?? null : null;
    const availableTypes = focusedSlice?.types ?? [];
    const activeType =
      activeFocus && focusType && availableTypes.some((t) => t.name === focusType) ? focusType : null;

    // If a specific subcategory/type is focused, scope entries for that category down to the chosen type
    const scopedEntries = activeType
      ? eventScopedEntries.filter(
          (e) => e.category !== activeFocus || (e.subcategory ?? 'No type') === activeType,
        )
      : eventScopedEntries;

    // Event-only filter: treat every scoped spend as "focused" so the chart shows just the event.
    const finalDays =
      activeEvent && !activeFocus
        ? buildDays(
            ic,
            rows,
            scopedEntries.map((e) => ({ ...e, category: '__all__' })),
            '__all__',
          )
        : buildDays(ic, rows, scopedEntries, activeFocus);

    // Order category pills with active spend first (highest to lowest), followed by remaining categories
    const sliceMap = new Map(slices.map((s) => [s.name, s.total]));
    const orderedNames = [...names].sort(
      (a, b) => (sliceMap.get(b) ?? 0) - (sliceMap.get(a) ?? 0) || names.indexOf(a) - names.indexOf(b),
    );

    const fullDays = buildDays(ic, rows, entries, null);
    return {
      ic,
      names: orderedNames,
      sliceMap,
      colorOf,
      activeFocus,
      activeType,
      availableTypes,
      activeEvent,
      evList,
      days: finalDays,
      fullDays,
      summary: summarize(ic, fullDays),
      slices,
      weekday: weekdayStats(finalDays, cycle.startDate),
      time: timeBuckets(scopedEntries, activeFocus),
      frequent: mostFrequent(scopedEntries, activeFocus),
      payments: paymentTotals(scopedEntries, activeFocus),
      savings: fromSavingsTotal(scopedEntries, activeFocus),
      biggest: biggestSpends(scopedEntries, activeFocus),
      listed: scopedEntries
        .filter((e) => !activeFocus || e.category === activeFocus)
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt),
    };
  }, [cycle, entries, rows, cats, events, occasions, focus, focusType, focusEvent]);

  if (!plan || !cycle) {
    return (
      <div className="px-6 pt-8">
        <h1 className="text-question font-semibold text-ink">Insights</h1>
        <p className="mt-2 text-body text-soft">Set up your month first, then your spending picture shows up here.</p>
      </div>
    );
  }
  if (!data) return <div className="flex-1" aria-busy="true" />;
  // No spends yet is not a special page: the whole layout shows with zeros.
  if (!entries) return <div className="flex-1" aria-busy="true" />;

  const {
    summary,
    fullDays,
    days,
    colorOf,
    activeFocus,
    activeType,
    availableTypes,
    activeEvent,
    evList,
    slices,
    sliceMap,
    weekday,
    time,
    frequent,
    payments,
    savings,
    biggest,
    names,
    listed,
  } = data;
  const focusColor = activeFocus ? colorOf[activeFocus] : colors.ink;
  const barColor = activeFocus ? focusColor : colors.ink;
  const fillPct = Math.min((summary.spentSoFar / cycle.planAmount) * 100, 100);
  // The pool already has lends taken out (and extra income added), so this matches the daily amount
  const left = roundMoney(summary.leftToLive);
  const cycleIncome = incomeBetween(incomes, cycle.monthStart, cycle.monthEnd);
  // Lends are charged to the month they were lent and repayments credited to the month they arrive (lib/lend.ts loanEffects)
  const inMonth = (d: string) => d >= cycle.monthStart && d <= cycle.monthEnd;
  const liveLoans = loans.filter((l) => l.deletedAt == null);
  const lentThisMonth = roundMoney(liveLoans.filter((l) => inMonth(l.lentOn)).reduce((t, l) => t + l.amount, 0));
  const paidBackThisMonth = roundMoney(liveLoans.flatMap((l) => l.repayments).filter((r) => inMonth(r.date)).reduce((t, r) => t + r.amount, 0));
  const incomeThisMonth = roundMoney(cycleIncome);
  const other = roundMoney(left - (cycle.planAmount - summary.spentSoFar - lentThisMonth + paidBackThisMonth + incomeThisMonth));
  const tryAgain = 'Close a few days to see this.';
  const space = currency.symbol.length > 1 ? ' ' : '';
  const paceRatio =
    summary.closedDays >= MIN_CLOSED_DAYS
      ? summary.spentOnClosed / summary.closedDays / (cycle.planAmount / cycle.totalDays)
      : null;
  const paceLevel: Level | null = paceRatio == null ? null : paceRatio <= 1 ? 'good' : paceRatio <= 1.1 ? 'warn' : 'bad';

  const hasFocus = !!(activeFocus || activeEvent);

  return (
    <div className="relative min-h-0 flex-1">
    <div className="h-full overflow-y-auto px-6 pb-28 pt-6" style={{ overflowAnchor: 'none' }}>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-question font-semibold text-ink">Insights</h1>
        <div className="flex items-center gap-1" role="group" aria-label="Month">
          <button
            type="button"
            aria-label="Earlier month"
            disabled={monthIdx >= months.length - 1}
            onClick={() => setMonthId(months[monthIdx + 1].id)}
            className="flex h-9 w-9 min-h-0 items-center justify-center rounded-full border border-line text-ink disabled:opacity-30"
          >
            ‹
          </button>
          <span className="min-w-[110px] text-center text-[13px] font-medium text-ink" aria-live="polite">
            {monthLabel(cycle)}
          </span>
          <button
            type="button"
            aria-label="Later month"
            disabled={monthIdx <= 0}
            onClick={() => setMonthId(months[monthIdx - 1].id)}
            className="flex h-9 w-9 min-h-0 items-center justify-center rounded-full border border-line text-ink disabled:opacity-30"
          >
            ›
          </button>
        </div>
      </div>

      {months.length <= 1 || monthIdx >= months.length - 1 ? (
        <p className="mt-2 text-right text-[12px] text-faint">
          {months.length <= 1 ? 'Your first month. Earlier months appear here once you have them.' : `Tracking began ${formatShort(months[months.length - 1].startDate)}, so there is nothing earlier.`}
        </p>
      ) : null}

      {/* Focus row: on the other tabs it is always there (fixed height), so turning a focus on or off never moves the page.
          On Overview the "All spending · tap a category…" line is gone, so the row only appears while a focus is on. */}
      {(sec !== 'Overview' || hasFocus) && (
      <div className="sticky top-0 z-10 -mx-6 mt-2 bg-white/95 px-6 py-1 backdrop-blur">
        <div className="relative h-8">
          <div aria-hidden={hasFocus} className={`absolute inset-0 flex items-center text-[12px] text-faint transition-opacity duration-300 ${hasFocus ? 'pointer-events-none opacity-0' : 'opacity-100'}`}>
            All spending · tap a category or event to focus
          </div>
          <div aria-hidden={!hasFocus} className={`absolute inset-0 flex items-center transition-opacity duration-300 ${hasFocus ? 'opacity-100' : 'pointer-events-none opacity-0'}`}>
            <div className="flex min-w-0 items-center gap-2 rounded-full bg-tint py-1 pl-3 pr-1 text-[12px] text-ink">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: focusColor }} />
              <span className="truncate">Showing <b>{[activeFocus, activeType, activeEvent].filter(Boolean).join(' · ')}</b></span>
              <button
                type="button"
                tabIndex={hasFocus ? 0 : -1}
                aria-label="Clear focus"
                onClick={() => { setFocus(null); setFocusType(null); setFocusEvent(null); }}
                className="flex h-6 w-6 min-h-0 shrink-0 items-center justify-center rounded-full bg-white text-[13px] text-ink shadow-sm"
              >
                ×
              </button>
            </div>
          </div>
        </div>
      </div>
      )}
      {sec === 'Overview' && (<>
      {/* 1. Summary */}
      <section className="mt-5 rounded-[20px] border border-line bg-white p-5 shadow-sm" aria-label="Summary">
        <div className="flex items-start justify-between gap-3">
          <p className="text-[13px] font-medium uppercase tracking-wide text-soft">
            {cycle.currentDay > cycle.totalDays ? 'Spent in the month' : 'Spent this month'}
          </p>
          <span className="num rounded-full bg-tint px-2.5 py-1 text-[12px] font-medium text-ink">
            {Math.round(fillPct)}% used
          </span>
        </div>
        <p className="num mt-1 text-big text-ink">
          <span className="text-faint">{currency.symbol}{space}</span>
          {num1(summary.spentSoFar)}
        </p>
        <p className={`num mt-1 text-[14px] ${left < 0 ? 'text-bad' : 'text-soft'}`}>
          {left < 0 ? `${inr1(-left)} over` : `${inr1(left)} left`} <span className="text-faint">· of {inr1(cycle.planAmount)}</span>
        </p>
        {cycleIncome > 0 && <p className="num mt-0.5 text-[12px] text-faint">+ {inr1(cycleIncome)} income this month, not counted as spent</p>}
        <div
          className="relative mt-5 h-3 rounded-full bg-tint"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={cycle.planAmount}
          aria-valuenow={Math.round(summary.spentSoFar)}
          aria-label="Spent so far"
        >
          <div
            className="h-3 rounded-full transition-all"
            style={{ width: `${fillPct}%`, background: paceLevel === 'bad' ? colors.bad : paceLevel === 'warn' ? colors.warm : colors.ink }}
          />
          <div
            className="absolute -top-1.5 h-[24px] w-[3px] rounded-full bg-good ring-2 ring-white"
            style={{ left: `calc(${summary.planMarker * 100}% - 1.5px)` }}
            title="On plan for today"
            aria-hidden="true"
          />
        </div>
        <div className="mt-2 flex items-center justify-between text-[12px] text-faint">
          <span>Day {summary.closedDays} of {cycle.totalDays}</span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-0.5 rounded-full bg-good" /> on plan
          </span>
        </div>
        <button
          type="button"
          onClick={() => setShowLeft(true)}
          className="ml-auto mt-3 flex h-8 min-h-0 items-center gap-1 text-[13px] font-medium text-soft"
        >
          View breakdown <span aria-hidden="true" className="text-[16px] leading-none text-faint">›</span>
        </button>
      </section>

      <Section title="At a glance" hint="What stands out this month.">
        <AtAGlance entries={entries} days={fullDays} startDate={cycle.startDate} planAmount={cycle.planAmount} totalDays={cycle.totalDays} colorOf={colorOf} />
      </Section>
      </>)}
      {sec === 'Trend' && (<>
      {/* 3. Spending over the month */}
      <Section title="Spending over the month" hint="Filter by category, type or event to zoom in.">
        <div className="grid grid-cols-2 rounded-key bg-tint p-1" role="group" aria-label="Chart view">
          {([
            ['each', 'Each day'],
            ['running', 'Running total'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              onClick={() => { captureEvent('insights_mode_changed', { mode: id }); setMode(id); }}
              aria-pressed={mode === id}
              className={`min-h-[40px] rounded-[10px] px-4 text-[14px] font-medium transition-all ${
                mode === id ? 'bg-white text-ink shadow-sm' : 'text-soft'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <SwipeRow label="Filter by category" className="mt-3">
          <div className="flex w-max items-center gap-1.5 pb-1">
            <button
              onClick={() => setFocus(null)}
              aria-pressed={!activeFocus}
              className={`flex h-9 min-h-0 items-center rounded-full border px-3.5 text-[13px] font-medium transition-colors ${
                !activeFocus ? 'border-ink bg-ink text-white' : 'border-line bg-white text-ink'
              }`}
            >
              All
            </button>
            {names.map((n) => {
              const catTotal = sliceMap.get(n) ?? 0;
              const isSelected = activeFocus === n;
              return (
                <button
                  key={n}
                  onClick={() => toggleFocus(n)}
                  aria-pressed={isSelected}
                  className={`flex h-9 min-h-0 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition-colors ${
                    isSelected
                      ? 'border-ink bg-white font-semibold text-ink'
                      : catTotal > 0
                        ? 'border-line bg-white text-ink'
                        : 'border-line/70 bg-white text-faint'
                  }`}
                >
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: colorOf[n] }} />
                  <span>{n}</span>
                  {catTotal > 0 && (
                    <span className="num text-[12px] text-soft">{compactINR(catTotal)}</span>
                  )}
                </button>
              );
            })}
          </div>
        </SwipeRow>

        {activeFocus && availableTypes.length > 0 && (
          <SwipeRow label="Filter by type" className="mt-2">
            <div className="flex w-max items-center gap-1.5 pb-1">
              <span className="text-[12px] font-medium text-soft">Type:</span>
              <button
                type="button"
                onClick={() => setFocusType(null)}
                aria-pressed={!activeType}
                className={`flex h-8 min-h-0 items-center rounded-full border px-3 text-[12px] font-medium transition-colors ${
                  !activeType ? 'border-ink bg-ink text-white' : 'border-line bg-white text-ink'
                }`}
              >
                All {activeFocus}
              </button>
              {availableTypes.map((t) => {
                const isTypeSel = activeType === t.name;
                return (
                  <button
                    key={t.name}
                    type="button"
                    onClick={() => setFocusType(isTypeSel ? null : t.name)}
                    aria-pressed={isTypeSel}
                    className={`flex h-8 min-h-0 items-center gap-1.5 rounded-full border px-3 text-[12px] font-medium transition-colors ${
                      isTypeSel ? 'border-ink bg-white text-ink' : 'border-line bg-white text-ink'
                    }`}
                  >
                    <span>{t.name}</span>
                    <span className="num text-[11px] text-soft">{inr1(t.total)}</span>
                  </button>
                );
              })}
            </div>
          </SwipeRow>
        )}

        {evList.length > 0 && (
          <SwipeRow label="Filter by event" className="mt-2">
            <div className="flex w-max items-center gap-1.5 pb-1">
              <span className="text-[12px] font-medium text-soft">Event:</span>
              <button
                onClick={() => setFocusEvent(null)}
                aria-pressed={!activeEvent}
                className={`flex h-8 min-h-0 items-center rounded-full border px-3 text-[12px] font-medium ${
                  !activeEvent ? 'border-ink bg-ink text-white' : 'border-line bg-white text-ink'
                }`}
              >
                All events
              </button>
              {evList.map((ev) => (
                <button
                  key={ev.name}
                  onClick={() => setFocusEvent(activeEvent === ev.name ? null : ev.name)}
                  aria-pressed={activeEvent === ev.name}
                  className={`flex h-8 min-h-0 items-center gap-1.5 rounded-full border px-3 text-[12px] font-medium ${
                    activeEvent === ev.name ? 'border-ink bg-white text-ink' : 'border-line bg-white text-ink'
                  }`}
                >
                  <span>{ev.name}</span>
                  <span className="num text-[11px] text-soft">{inr1(ev.total)}</span>
                </button>
              ))}
            </div>
          </SwipeRow>
        )}

        <div className="mt-3 rounded-[20px] border border-line bg-white p-3">
          <DayChart
            days={days}
            mode={mode}
            focus={activeType ? `${activeFocus} · ${activeType}` : activeFocus ?? activeEvent}
            focusColor={focusColor}
            planAmount={cycle.planAmount}
            startDate={cycle.startDate}
            totalDays={cycle.totalDays}
          />
        </div>
      </Section>

      </>)}
      {sec === 'Categories' && (<>
      {/* 4. Where it went */}
      <Section title="Where it went" hint="Tap a slice to focus the whole page on it.">
        {slices.length === 0 ? (
          <p className="text-body text-soft">Nothing to split up yet.</p>
        ) : (
          <>
            <Donut slices={slices} colorOf={colorOf} focus={activeFocus} onFocus={toggleFocus} />
            <CategoryList
              slices={slices}
              colorOf={colorOf}
              focus={activeFocus}
              onFocus={toggleFocus}
              focusType={activeType}
              onFocusType={(t) => setFocusType(activeType === t ? null : t)}
            />
          </>
        )}
      </Section>

      </>)}
      {sec === 'Categories' && !!(activeFocus || activeEvent) && (<>
      {/* 4a. Every spend behind the numbers: same for any month, tap to edit */}
      {(
        <Section
          title={`Spends${activeFocus ? ` in ${activeFocus}` : ''}${activeType ? ` · ${activeType}` : ''}${activeEvent ? ` · ${activeEvent}` : ''}`}
          hint="Tap a spend to see or change it."
        >
          {listed.length === 0 ? (
            <p className="text-body text-soft">No spends here this month.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {listed.map((e) => (
                <li key={e.id}>
                  <button
                    type="button"
                    onClick={() => setEditing(e)}
                    className="flex w-full items-center gap-3 rounded-note border border-line bg-white p-3 text-left"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-medium text-ink">{e.label}</p>
                      <p className="truncate text-[12px] text-faint">
                        {formatWithWeekday(e.date)} · {e.subcategory ?? e.category}
                        {e.payment ? ` · ${e.payment}` : ''}
                      </p>
                    </div>
                    <p className="num text-[16px] font-semibold text-ink">{inr1(e.amount)}</p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Section>
      )}

      </>)}
      {sec === 'Events' && (<>
      <EventsSection
        planNames={(occasions ?? []).map((o) => o.event.name)}
        events={evList}
        entries={entries ?? []}
        activeEvent={activeEvent}
        activeFocus={activeFocus}
        colorOf={colorOf}
        onToggleEvent={(name) => setFocusEvent(activeEvent === name ? null : name)}
        onToggleCategory={toggleFocus}
        onEditEntry={setEditing}
      />
      </>)}
      {sec === 'Categories' && (<>
      {/* 4c. By payment mode */}
      {payments.length > 0 && (
        <Section title="By payment mode" hint="How you paid, by share of spend.">
          <div className="rounded-note border border-line bg-white p-4">
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-tint" aria-hidden="true">
              {payments.map((p, i) => (
                <div
                  key={p.name}
                  className="h-full border-r-2 border-white last:border-r-0"
                  style={{ width: `${p.pct}%`, background: categoryRamp[i % categoryRamp.length] }}
                />
              ))}
            </div>
            <ul className="mt-4 flex flex-col gap-3">
              {payments.map((p, i) => (
                <li key={p.name} className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ background: categoryRamp[i % categoryRamp.length] }}
                    />
                    <div>
                      <p className="text-[14px] font-medium text-ink">{p.name}</p>
                      <p className="text-[12px] text-faint">
                        {p.count} {p.count === 1 ? 'spend' : 'spends'}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="num text-[16px] font-semibold text-ink">{inr1(p.total)}</p>
                    <p className="num text-[12px] text-soft">{Math.round(p.pct)}%</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </Section>
      )}

      </>)}
      {sec === 'Trend' && (<>
      {/* 5. By day of week */}
      <Section title="By day of week" hint="Which days run hotter than usual.">
        {weekday.closedCount >= MIN_CLOSED_DAYS ? (
          <WeekdayChart stats={weekday.stats} usual={weekday.usual} color={barColor} hotColor={activeFocus ? undefined : HOT} resetKey={activeFocus} />
        ) : (
          <p className="text-body text-soft">{tryAgain}</p>
        )}
      </Section>

      </>)}
      {sec === 'Trend' && (<>
      {/* 6. By time of day */}
      <Section title="By time of day" hint="When in the day your money moves.">
        <TimeOfDayChart buckets={time} color={barColor} hotColor={activeFocus ? undefined : HOT} resetKey={activeFocus} />
      </Section>

      </>)}
      {sec === 'Overview' && (<>
      {/* 7. Patterns */}
      <Section title="Patterns">
        <div className="flex flex-col gap-2.5">
          {frequent ? (
            <Note tone="neutral">
              <span className="font-semibold">{frequent.label}</span> is your most frequent spend: {frequent.count} times,{' '}
              {inr1(frequent.total)} in total.
            </Note>
          ) : (
            <p className="text-body text-soft">Patterns show up once you have a few repeat spends.</p>
          )}
          {leftovers.byMonth.some((l) => l.monthId === cycle.id) && (
            <Note tone="good">
              <span className="font-semibold">{inr1(leftovers.byMonth.find((l) => l.monthId === cycle.id)!.amount)}</span> left over this month was moved to savings.
            </Note>
          )}
          {leftovers.total > 0 && (
            <Note tone="good">
              <span className="font-semibold">{inr1(leftovers.total)}</span> saved from leftovers
              {leftovers.months > 1 ? ` across ${leftovers.months} months` : ''}.
            </Note>
          )}
          {savings > 0 && <Note tone="adjust">{inr1(savings)} taken from savings this month.</Note>}
        </div>
      </Section>

      </>)}
      {sec === 'Overview' && (<>
      {/* 8. Biggest spends */}
      <Section title="Biggest spends" hint="Your five largest this month.">
        {biggest.length === 0 ? (
          <p className="text-body text-soft">Nothing here yet.</p>
        ) : (
          <ol className="flex flex-col gap-2.5">
            {biggest.map((e, i) => (
              <li key={e.id ?? i}>
              <button type="button" onClick={() => setEditing(e)} className="flex w-full items-center gap-3 rounded-note border border-line bg-white p-3.5 text-left">
                <span
                  className={`num flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold ${
                    i === 0 ? 'bg-ink text-white' : 'bg-tint text-soft'
                  }`}
                >
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-medium text-ink">
                    {e.label}
                    {e.fromSavings && (
                      <span className="ml-2 rounded-full bg-warm/10 px-2 py-0.5 text-[11px] text-ink">from savings</span>
                    )}
                  </p>
                  <p className="truncate text-[12px] text-faint">
                    {formatWithWeekday(dateOfDay(cycle.startDate, e.day))} · {e.subcategory ?? e.category}
                    {e.payment ? ` · ${e.payment}` : ''}
                    {e.event ? ` · ${e.event}` : ''}
                  </p>
                  {e.note && <p className="mt-0.5 truncate text-[12px] text-soft">{e.note}</p>}
                </div>
                <p className="num text-[18px] font-semibold text-ink">{inr1(e.amount)}</p>
              </button>
              </li>
            ))}
          </ol>
        )}
      </Section>
      </>)}
      {showLeft && (
        <div className="plan-fade absolute inset-0 z-[50] flex items-end bg-ink/40" role="presentation" onClick={() => setShowLeft(false)}>
          <div role="dialog" aria-modal="true" aria-label="How left is worked out" onClick={(e) => e.stopPropagation()}
            className="plan-up w-full rounded-t-[24px] bg-white px-6 pt-3" style={{ paddingBottom: 'calc(var(--safe-bottom) + 28px)' }}>
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line" />
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[20px] font-semibold text-ink">How left is worked out</h2>
              <button type="button" onClick={() => setShowLeft(false)} aria-label="Close" className="flex h-8 min-h-0 w-8 items-center justify-center text-[20px] leading-none text-faint">×</button>
            </div>
            <div className="mt-3">
              {([
                ['To live on', cycle.planAmount, '', 'ink', true],
                ['Spent', summary.spentSoFar, '− ', 'ink', true],
                ['Lent this month', lentThisMonth, '− ', 'warm', lentThisMonth > 0],
                ['Paid back this month', paidBackThisMonth, '+ ', 'good', paidBackThisMonth > 0],
                ['Extra income', incomeThisMonth, '+ ', 'good', incomeThisMonth > 0],
                ['Other adjustments', Math.abs(other), other < 0 ? '− ' : '+ ', 'ink', Math.abs(other) >= 0.5],
              ] as const).filter((r) => r[4]).map(([label, v, sign, tone]) => (
                <div key={label} className="flex items-baseline justify-between py-2 text-[14px]">
                  <span className="text-soft">{label}</span>
                  <span className={`num ${tone === 'warm' ? 'text-warm' : tone === 'good' ? 'text-good' : 'text-ink'}`}>{sign}{inr1(v)}</span>
                </div>
              ))}
              <div className="my-1 border-t-[1.5px] border-dashed border-line" />
              <div className="flex items-baseline justify-between py-2 text-[16px] font-semibold">
                <span className="text-ink">{left < 0 ? 'Over by' : 'Left'}</span>
                <span className={`num ${left < 0 ? 'text-bad' : 'text-ink'}`}>{inr1(Math.abs(left))}</span>
              </div>
              <p className="mt-2 text-[12px] leading-relaxed text-faint">Money you lend is set aside from this month when you lend it. It comes back in the month it is paid back.</p>
            </div>
          </div>
        </div>
      )}
      {editing && <EditSpendSheet entry={editing} onClose={() => setEditing(null)} />}
    </div>
    <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center">
      <div role="tablist" aria-label="Insights sections" className="pointer-events-auto flex gap-0.5 rounded-full border border-line bg-white/95 p-0.5 shadow-lg backdrop-blur">
        {INSIGHTS_SECS.map((k) => (
          <button
            key={k}
            role="tab"
            aria-selected={sec === k}
            onClick={() => setSec(k)}
            className={`h-8 min-h-0 rounded-full px-3 text-[12px] font-medium ${sec === k ? 'bg-ink text-white' : 'text-soft'}`}
          >
            {k}
          </button>
        ))}
      </div>
    </div>
    </div>
  );
}
