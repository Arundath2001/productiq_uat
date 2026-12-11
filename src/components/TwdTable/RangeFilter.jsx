/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from "react";
import { ResponsiveFilter } from "./ResponsiveFilter";
import { cn, useDidUpdate } from "./utils";

export function RangeFilter({
  title,
  Icon,
  MinPrefixIcon,
  MaxPrefixIcon,
  buttonText,
  name,
  table,
}) {
  const [minValue, setMinValue] = useState("");
  const [maxValue, setMaxValue] = useState("");
  const minInputRef = useRef(null);

  const hasFilter = minValue !== "" || maxValue !== "";

  useDidUpdate(() => {
    table.setFilters((prev) => {
      const next = { ...prev };
      if (minValue !== "" || maxValue !== "") {
        next[name] = { min: minValue, max: maxValue };
      } else {
        delete next[name];
      }
      if (JSON.stringify(prev) === JSON.stringify(next)) return prev;
      return next;
    });
  }, [minValue, maxValue]);

  useDidUpdate(() => {
    if (!table.filters?.[name] && (minValue !== "" || maxValue !== "")) {
      setMinValue("");
      setMaxValue("");
    }
  }, [table.filters]);

  useEffect(() => {
    minInputRef.current?.focus();
  }, []);

  return (
    <ResponsiveFilter
      active={hasFilter}
      buttonContent={
        <>
          {Icon && <Icon className="h-3.5 w-3.5" />}
          <span>{title}</span>
          {hasFilter && (
            <>
              <span className="h-3.5 w-px bg-blue-200" />
              <span className="font-semibold">
                {buttonText
                  ? buttonText({ min: minValue, max: maxValue })
                  : `${minValue || "0"} – ${maxValue || "∞"}`}
              </span>
            </>
          )}
        </>
      }
    >
      <div className="w-72">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-3 py-2">
          <p className="truncate text-xs font-semibold text-slate-800">{title}</p>
          {hasFilter && (
            <button
              type="button"
              onClick={() => {
                setMinValue("");
                setMaxValue("");
              }}
              className="rounded-lg bg-white px-2 py-1 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100 cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

        <div className="flex gap-2.5 p-3">
          <div className="flex-1">
            <label className="mb-1 block text-[11px] font-medium text-slate-500">
              Min
            </label>
            <div className="relative">
              {MinPrefixIcon && (
                <MinPrefixIcon className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              )}
              <input
                ref={minInputRef}
                type="number"
                value={minValue}
                onChange={(e) => setMinValue(e.target.value)}
                placeholder="Min"
                className={cn(
                  "h-8 w-full rounded-lg border border-slate-200 px-2.5 text-xs text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20",
                  MinPrefixIcon && "pl-8"
                )}
              />
            </div>
          </div>

          <div className="flex-1">
            <label className="mb-1 block text-[11px] font-medium text-slate-500">
              Max
            </label>
            <div className="relative">
              {MaxPrefixIcon && (
                <MaxPrefixIcon className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              )}
              <input
                type="number"
                value={maxValue}
                onChange={(e) => setMaxValue(e.target.value)}
                placeholder="Max"
                className={cn(
                  "h-8 w-full rounded-lg border border-slate-200 px-2.5 text-xs text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20",
                  MaxPrefixIcon && "pl-8"
                )}
              />
            </div>
          </div>
        </div>
      </div>
    </ResponsiveFilter>
  );
}
