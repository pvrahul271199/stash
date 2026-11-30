'use client';
import { useEffect, useRef } from 'react';
import { MONTHS, WEEKDAYS, addDays, daysBetween, formatLong, formatShort, todayISO } from '@/lib/dates';

/**
 * Makes a horizontal scroller usable with a mouse (touch already scrolls natively, and the scrollbar is hidden):
 * the wheel scrolls it sideways and a mouse can drag it. A drag never counts as a click on a day.
 */
export function useDragScroll(ref: React.RefObject<HTMLElement | null>) {
  const moved = useRef(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    let startX = 0;
    let startLeft = 0;
    let down = false;
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      down = true;
      moved.current = false;
      startX = e.clientX;
      startLeft = el.scrollLeft;
    };
    const onMove = (e: PointerEvent) => {
      if (!down) return;
      const dx = e.clientX - startX;
      if (!moved.current && Math.abs(dx) > 4) {
        moved.current = true;
        el.style.scrollBehavior = 'auto';
        el.style.scrollSnapType = 'none';
      }
      if (moved.current) el.scrollLeft = startLeft - dx;
    };
    const onUp = () => {
      if (!down) return;
      down = false;
      el.style.scrollBehavior = '';
      el.style.scrollSnapType = '';
    };
    const onClickCapture = (e: MouseEvent) => {
      if (moved.current) {
        e.stopPropagation();
        e.preventDefault();
        moved.current = false;
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    el.addEventListener('click', onClickCapture, true);
    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      el.removeEventListener('click', onClickCapture, true);
    };
  }, [ref]);
}

/**
 * "Start tracking from": one scrollable row of days, from `min` to `max` (see `startDateRange`). Today opens in the
 * centre, the chosen day has a short bar under it, edges fade, there is no scrollbar. Tapping a day picks it and glides
 * it to the centre. Small caption above says which day is chosen.
 */
export function StartDateStrip({ value, min, max, onChange }: { value: string; min: string; max: string; onChange: (iso: string) => void }) {
  const today = todayISO();
  const days = Array.from({ length: Math.max(0, daysBetween(min, max)) + 1 }, (_, i) => addDays(min, i));
  const done = useRef(false);
  const scroller = useRef<HTMLDivElement | null>(null);
  useDragScroll(scroller);
  const center = (el: HTMLDivElement | null) => {
    scroller.current = el;
    if (!el || done.current) return;
    done.current = true;
    const t = el.querySelector<HTMLElement>('[data-today]');
    if (t) el.scrollLeft = t.offsetLeft - el.clientWidth / 2 + t.offsetWidth / 2;
  };
  const fade = 'pointer-events-none absolute inset-y-0 w-8 from-white to-transparent';
  return (
    <section aria-label="Start tracking from">
      <p className="text-[12px] text-soft">
        Start tracking from <span className="font-semibold text-ink">{value === today ? `today, ${formatShort(value)}` : formatLong(value)}</span>
      </p>
      <div className="relative -mx-6 mt-1">
        <div
          ref={center}
          className="no-scrollbar flex cursor-grab select-none snap-x snap-proximity gap-1 overflow-x-auto scroll-smooth px-6 pb-1"
          style={{ WebkitOverflowScrolling: 'touch', overscrollBehaviorX: 'contain' }}
        >
          {days.map((d) => {
            const on = d === value;
            const wd = new Date(`${d}T00:00:00Z`).getUTCDay();
            const dom = Number(d.slice(8, 10));
            return (
              <button
                key={d}
                type="button"
                data-today={d === today ? '' : undefined}
                aria-pressed={on}
                aria-label={formatLong(d)}
                onClick={(e) => {
                  onChange(d);
                  e.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
                }}
                className="flex min-h-0 w-11 shrink-0 snap-center flex-col items-center py-1.5"
              >
                <span className="text-[10px] text-faint">{dom === 1 ? MONTHS[Number(d.slice(5, 7)) - 1] : WEEKDAYS[wd]}</span>
                <span className={`num mt-0.5 text-[18px] ${on ? 'font-semibold text-ink' : 'text-soft'}`}>{dom}</span>
                <span className={`mt-1 h-0.5 w-4 rounded-full ${on ? 'bg-ink' : 'bg-transparent'}`} />
              </button>
            );
          })}
        </div>
        <span aria-hidden className={`${fade} left-0 bg-gradient-to-r`} />
        <span aria-hidden className={`${fade} right-0 bg-gradient-to-l`} />
      </div>
    </section>
  );
}
