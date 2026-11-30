'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { Popover } from './Popover';

const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
/** Week starts on Saturday (common in the region). getDay(): 0 = Sunday … 6 = Saturday. */
const WEEK = [
  { d: 6, short: 'سبت', full: 'السبت' },
  { d: 0, short: 'أحد', full: 'الأحد' },
  { d: 1, short: 'اثنين', full: 'الاثنين' },
  { d: 2, short: 'ثلاثاء', full: 'الثلاثاء' },
  { d: 3, short: 'أربعاء', full: 'الأربعاء' },
  { d: 4, short: 'خميس', full: 'الخميس' },
  { d: 5, short: 'جمعة', full: 'الجمعة' },
];

const pad = (n: number) => String(n).padStart(2, '0');
const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
function fromISO(s: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return Number.isNaN(d.getTime()) ? null : d;
}
const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const addMonths = (d: Date, n: number) => {
  const target = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  return new Date(target.getFullYear(), target.getMonth(), Math.min(d.getDate(), last));
};

/** Compact form for the trigger, e.g. "30 نوفمبر 2026". */
export function formatArabicShort(d: Date) {
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatArabicLong(d: Date) {
  const wd = WEEK.find((w) => w.d === d.getDay())?.full ?? '';
  return `${wd}، ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

interface DatePickerProps {
  id?: string;
  value: string; // YYYY-MM-DD
  onChange: (value: string) => void;
  disabled?: boolean;
  /** Latest selectable day (YYYY-MM-DD). Defaults to today. */
  max?: string;
  label: string;
}

export function DatePicker({ id, value, onChange, disabled, max, label }: DatePickerProps) {
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const today = useMemo(() => {
    const t = new Date();
    return new Date(t.getFullYear(), t.getMonth(), t.getDate());
  }, []);
  const maxDate = useMemo(() => fromISO(max ?? '') ?? today, [max, today]);
  const selected = fromISO(value);

  const [open, setOpen] = useState(false);
  const [view, setView] = useState<'days' | 'months'>('days');
  const [cursor, setCursor] = useState<Date>(selected ?? today); // focused day
  const [yearCursor, setYearCursor] = useState<number>((selected ?? today).getFullYear());

  const show = () => {
    if (disabled) return;
    const start = selected ?? today;
    setCursor(start);
    setYearCursor(start.getFullYear());
    setView('days');
    setOpen(true);
  };

  const close = () => setOpen(false);
  const pick = (d: Date) => {
    if (d > maxDate) return;
    onChange(toISO(d));
    close();
    triggerRef.current?.focus();
  };

  // Move DOM focus to the focused day so screen readers and keys follow it.
  useEffect(() => {
    if (!open || view !== 'days') return;
    const el = gridRef.current?.querySelector<HTMLButtonElement>(`[data-day="${toISO(cursor)}"]`);
    el?.focus({ preventScroll: true });
  }, [open, view, cursor]);

  const monthStart = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const daysInMonth = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
  const leading = (monthStart.getDay() - 6 + 7) % 7; // blanks before the 1st (Saturday-first)
  const cells: (Date | null)[] = [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(cursor.getFullYear(), cursor.getMonth(), i + 1)),
  ];
  while (cells.length % 7) cells.push(null);

  const nextMonthDisabled = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1) > maxDate;

  const onGridKey = (e: React.KeyboardEvent) => {
    const rtl = true;
    const map: Record<string, number> = {
      ArrowRight: rtl ? -1 : 1,
      ArrowLeft: rtl ? 1 : -1,
      ArrowDown: 7,
      ArrowUp: -7,
    };
    if (e.key in map) {
      e.preventDefault();
      const next = addDays(cursor, map[e.key]);
      setCursor(next > maxDate ? maxDate : next);
    } else if (e.key === 'PageDown' || e.key === 'PageUp') {
      e.preventDefault();
      const next = addMonths(cursor, e.key === 'PageDown' ? 1 : -1);
      setCursor(next > maxDate ? maxDate : next);
    } else if (e.key === 'Home') {
      e.preventDefault();
      setCursor(monthStart);
    } else if (e.key === 'End') {
      e.preventDefault();
      const end = new Date(cursor.getFullYear(), cursor.getMonth(), daysInMonth);
      setCursor(end > maxDate ? maxDate : end);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      pick(cursor);
    }
  };

  return (
    <div className="select-wrap">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        className={`select-trigger${open ? ' open' : ''}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={selected ? `${label}: ${formatArabicLong(selected)}` : label}
        disabled={disabled}
        onClick={() => (open ? close() : show())}
        onKeyDown={(e) => {
          if (!open && (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            show();
          }
        }}
      >
        <span className={`select-value${selected ? '' : ' placeholder'}`}>
          <CalendarDays size={17} aria-hidden="true" style={{ color: 'var(--primary)', flex: 'none' }} />
          <span className="truncate" title={selected ? formatArabicLong(selected) : undefined}>
            {selected ? formatArabicShort(selected) : 'اختر التاريخ'}
          </span>
        </span>
      </button>

      <Popover anchorRef={triggerRef} open={open} onClose={close} label={label} sheetTitle={label} minWidth={320} estimatedHeight={400}>
        <div className="cal">
          {view === 'days' ? (
            <>
              <div className="cal-head">
                {/* RTL: the earlier month is on the right */}
                <button type="button" className="icon-btn" aria-label="الشهر السابق" onClick={() => setCursor(addMonths(cursor, -1))}>
                  <ChevronRight size={18} />
                </button>
                <button
                  type="button"
                  className="cal-title"
                  onClick={() => {
                    setYearCursor(cursor.getFullYear());
                    setView('months');
                  }}
                  aria-label={`${MONTHS[cursor.getMonth()]} ${cursor.getFullYear()} — اختيار الشهر والسنة`}
                >
                  {MONTHS[cursor.getMonth()]} <span className="t-num">{cursor.getFullYear()}</span>
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label="الشهر التالي"
                  disabled={nextMonthDisabled}
                  onClick={() => setCursor(addMonths(cursor, 1) > maxDate ? maxDate : addMonths(cursor, 1))}
                >
                  <ChevronLeft size={18} />
                </button>
              </div>

              <div className="cal-week" aria-hidden="true">
                {WEEK.map((w) => (
                  <span key={w.d} title={w.full}>
                    {w.short}
                  </span>
                ))}
              </div>

              <div ref={gridRef} className="cal-grid" role="grid" aria-label={`${MONTHS[cursor.getMonth()]} ${cursor.getFullYear()}`} onKeyDown={onGridKey}>
                {cells.map((d, i) =>
                  d ? (
                    <button
                      key={i}
                      type="button"
                      role="gridcell"
                      data-day={toISO(d)}
                      tabIndex={sameDay(d, cursor) ? 0 : -1}
                      disabled={d > maxDate}
                      aria-selected={!!selected && sameDay(d, selected)}
                      aria-current={sameDay(d, today) ? 'date' : undefined}
                      aria-label={formatArabicLong(d)}
                      className={[
                        'cal-day',
                        selected && sameDay(d, selected) ? 'selected' : '',
                        sameDay(d, today) ? 'today' : '',
                        sameDay(d, cursor) ? 'focused' : '',
                      ].join(' ')}
                      onClick={() => pick(d)}
                    >
                      {d.getDate()}
                    </button>
                  ) : (
                    <span key={i} className="cal-blank" />
                  )
                )}
              </div>

              <div className="cal-foot">
                <button type="button" className="btn btn-tertiary btn-sm" onClick={() => pick(today)}>
                  اليوم
                </button>
                {selected && <span className="t-meta truncate">{formatArabicLong(selected)}</span>}
              </div>
            </>
          ) : (
            <>
              <div className="cal-head">
                <button type="button" className="icon-btn" aria-label="السنة السابقة" onClick={() => setYearCursor((y) => y - 1)}>
                  <ChevronRight size={18} />
                </button>
                <button type="button" className="cal-title" onClick={() => setView('days')} aria-label="العودة إلى الأيام">
                  <span className="t-num">{yearCursor}</span>
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label="السنة التالية"
                  disabled={yearCursor >= maxDate.getFullYear()}
                  onClick={() => setYearCursor((y) => y + 1)}
                >
                  <ChevronLeft size={18} />
                </button>
              </div>
              <div className="cal-months" role="listbox" aria-label="الأشهر">
                {MONTHS.map((m, i) => {
                  const first = new Date(yearCursor, i, 1);
                  const isDisabled = first > maxDate;
                  const isCurrent = cursor.getFullYear() === yearCursor && cursor.getMonth() === i;
                  return (
                    <button
                      key={m}
                      type="button"
                      role="option"
                      aria-selected={isCurrent}
                      disabled={isDisabled}
                      className={`cal-month${isCurrent ? ' selected' : ''}`}
                      onClick={() => {
                        const next = new Date(yearCursor, i, Math.min(cursor.getDate(), new Date(yearCursor, i + 1, 0).getDate()));
                        setCursor(next > maxDate ? maxDate : next);
                        setView('days');
                      }}
                    >
                      {m}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </Popover>
    </div>
  );
}
