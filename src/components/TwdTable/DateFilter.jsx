/* eslint-disable react/prop-types */
import { useMemo, useState } from "react";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react";
import { ResponsiveFilter } from "./ResponsiveFilter";
import { cn, formatDateISO, formatDateMedium, useDidUpdate } from "./utils";

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function isSameDay(a, b) {
  if (!a || !b) return false;
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function stripTime(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/**
 * Self-contained interactive calendar supporting single and range selection.
 */
export function MiniCalendar({ value = [], mode = "single", onChange }) {
  const initialDate = Array.isArray(value) && value[0] ? value[0] : new Date();
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());

  const startDate = Array.isArray(value) && value[0] ? stripTime(value[0]) : null;
  const endDate = Array.isArray(value) && value[1] ? stripTime(value[1]) : null;

  const days = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells = [];

    for (let i = 0; i < firstDay; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(new Date(viewYear, viewMonth, d));
    }
    return cells;
  }, [viewYear, viewMonth]);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleDayClick = (day) => {
    const picked = stripTime(day);
    if (mode !== "range") {
      onChange?.([picked]);
      return;
    }

    if (!startDate || (startDate && endDate)) {
      onChange?.([picked]);
    } else if (picked < startDate) {
      onChange?.([picked, startDate]);
    } else if (isSameDay(picked, startDate)) {
      onChange?.([picked]);
    } else {
      onChange?.([startDate, picked]);
    }
  };

  const applyPreset = (preset) => {
    const today = stripTime(new Date());
    if (preset === "today") {
      onChange?.(mode === "range" ? [today, today] : [today]);
    } else if (preset === "7d") {
      const from = new Date(today);
      from.setDate(from.getDate() - 6);
      onChange?.([from, today]);
    } else if (preset === "30d") {
      const from = new Date(today);
      from.setDate(from.getDate() - 29);
      onChange?.([from, today]);
    } else if (preset === "month") {
      const from = new Date(today.getFullYear(), today.getMonth(), 1);
      onChange?.([from, today]);
    }
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
  };

  return (
    <div className="w-72 p-3 select-none">
      {mode === "range" && (
        <div className="mb-2.5 flex flex-wrap gap-1.5">
          {[
            { id: "today", label: "Today" },
            { id: "7d", label: "7 Days" },
            { id: "30d", label: "30 Days" },
            { id: "month", label: "This Month" },
          ].map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset.id)}
              className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-600 transition-colors hover:bg-blue-50 hover:text-blue-700 cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>
      )}

      <div className="mb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={prevMonth}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
          aria-label="Previous month"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="text-xs font-semibold text-slate-800">
          {MONTHS[viewMonth]} {viewYear}
        </span>
        <button
          type="button"
          onClick={nextMonth}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
          aria-label="Next month"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-0.5 text-center">
        {WEEKDAYS.map((d) => (
          <div
            key={d}
            className="py-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400"
          >
            {d}
          </div>
        ))}
        {days.map((day, idx) => {
          if (!day) return <div key={`empty-${idx}`} />;

          const isStart = isSameDay(day, startDate);
          const isEnd = isSameDay(day, endDate);
          const inRange =
            startDate && endDate && day > startDate && day < endDate;
          const isToday = isSameDay(day, new Date());

          return (
            <button
              key={day.toISOString()}
              type="button"
              onClick={() => handleDayClick(day)}
              className={cn(
                "flex h-8 w-full items-center justify-center text-xs transition-colors cursor-pointer",
                isStart || isEnd
                  ? "rounded-lg bg-blue-600 font-semibold text-white shadow-xs"
                  : inRange
                    ? "bg-blue-50 font-medium text-blue-700"
                    : "rounded-lg text-slate-700 hover:bg-slate-100",
                isToday && !isStart && !isEnd && "ring-1 ring-blue-300 font-semibold"
              )}
            >
              {day.getDate()}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function DateFilter({ table, title, config, name }) {
  const [selectedValues, setSelectedValues] = useState(undefined);
  const mode = config?.mode === "range" ? "range" : "single";

  const handleDateChange = (dates) => {
    setSelectedValues(dates);

    table.setFilters((prev) => {
      const next = { ...prev };

      if (Array.isArray(dates) && dates.length > 0) {
        const from = formatDateISO(dates[0]);
        const to = dates.length === 2 ? formatDateISO(dates[1]) : undefined;
        next[name] = to ? { from, to } : { from };
      } else {
        delete next[name];
      }

      if (JSON.stringify(prev) === JSON.stringify(next)) return prev;
      return next;
    });
  };

  useDidUpdate(() => {
    if (!table.filters?.[name] && selectedValues !== undefined) {
      setSelectedValues(undefined);
    }
  }, [table.filters]);

  const hasSelection = Array.isArray(selectedValues) && selectedValues.length > 0;

  return (
    <ResponsiveFilter
      active={hasSelection}
      buttonContent={
        <>
          <CalendarIcon className="h-3.5 w-3.5" />
          <span>{title}</span>
          {hasSelection && (
            <>
              <span className="h-3.5 w-px bg-blue-200" />
              <span className="font-semibold">
                {formatDateMedium(selectedValues[0])}
                {selectedValues[1] ? ` - ${formatDateMedium(selectedValues[1])}` : ""}
              </span>
            </>
          )}
        </>
      }
    >
      <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-3 py-2">
        <p className="truncate text-xs font-semibold text-slate-800">{title}</p>
        {hasSelection && (
          <button
            type="button"
            onClick={() => handleDateChange(undefined)}
            className="rounded-lg bg-white px-2 py-1 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100 cursor-pointer"
          >
            Clear
          </button>
        )}
      </div>

      <MiniCalendar
        value={selectedValues || []}
        mode={mode}
        onChange={handleDateChange}
      />
    </ResponsiveFilter>
  );
}
