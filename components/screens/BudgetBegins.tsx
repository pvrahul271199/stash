'use client';
import { PrimaryButton } from '../ui/Button';
import { daysBetween, formatWithWeekday, todayISO } from '@/lib/dates';

/** Shown when the plan was set to start on a later day: nothing is budgeted until then. */
export function BudgetBegins({ startsOn, onStartToday }: { startsOn: string; onStartToday: () => void }) {
  const days = Math.max(1, daysBetween(todayISO(), startsOn));
  return (
    <main className="flex h-full flex-col justify-center px-6 pb-6 text-center">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-soft">Your plan is saved</p>
      <h1 className="mt-3 font-sans text-[26px] font-semibold leading-snug text-ink">Budgeting begins on {formatWithWeekday(startsOn)}</h1>
      <p className="mt-2 text-[14px] text-soft">
        {days === 1 ? 'That is tomorrow.' : `That is in ${days} days.`} Your daily amount appears then. Want to begin now instead?
      </p>
      <div className="mt-8">
        <PrimaryButton onClick={onStartToday}>Start today instead</PrimaryButton>
      </div>
    </main>
  );
}
