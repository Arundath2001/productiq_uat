/* eslint-disable react-hooks/exhaustive-deps, react/prop-types */
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Calendar, Check, Filter, RotateCcw, Search, X } from "lucide-react";
import { Badge, Checkbox } from "./ui";
import { ResponsiveFilter } from "./ResponsiveFilter";
import { MiniCalendar } from "./DateFilter";
import {
  cn,
  deepCleanNulls,
  existedValue,
  formatDateISO,
  formatDateMedium,
  fuzzyMatch,
  parseDateInput,
  useDidUpdate,
} from "./utils";

const isEmptyOptionValue = (value) =>
  value === undefined || value === null || value === "";

const getOptionLabel = (item, labelField, valueField) => {
  const label =
    item?.[labelField] ?? item?.label ?? item?.name ?? item?.title ?? "";
  if (!isEmptyOptionValue(label)) return String(label);
  const value = item?.[valueField];
  return isEmptyOptionValue(value) ? "" : String(value);
};

// ========> Text Search Input
const TextFilterInput = ({
  className,
  name,
  defaultValue = "",
  onChange,
  reset,
  Icon,
  placeholder = "Search...",
}) => {
  const [value, setValue] = useState(defaultValue);

  useEffect(() => {
    onChange({ name, value });
  }, []);

  useDidUpdate(() => {
    onChange({ name, value });
  }, [value]);

  useDidUpdate(() => {
    setValue("");
  }, [reset]);

  return (
    <div className={cn("relative flex items-center", className)}>
      {Icon ? (
        <Icon className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-400" />
      ) : (
        <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-400" />
      )}
      <input
        type="text"
        value={value || ""}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        className="h-8 w-full min-w-[180px] rounded-xl border border-slate-200 bg-white pr-7 pl-8.5 text-xs text-slate-800 placeholder-slate-400 outline-none transition-all focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20 sm:w-56"
      />
      {value ? (
        <button
          type="button"
          onClick={() => setValue("")}
          aria-label="Clear search"
          className="absolute right-2 flex h-4 w-4 items-center justify-center rounded-full text-slate-400 hover:bg-slate-200 hover:text-slate-700 cursor-pointer"
        >
          <X className="h-3 w-3" />
        </button>
      ) : null}
    </div>
  );
};

// ========> Select Combobox Filter
const SelectFilterBox = ({
  title,
  options = [],
  labelField = "label",
  valueField = "value",
  Icon,
  name,
  defaultValue,
  isMulti = false,
  renderPrefix,
  resetOption = true,
  showCheckbox = true,
  reset,
  onChange = () => {},
}) => {
  const [value, setValue] = useState(() => defaultValue || (isMulti ? [] : {}));
  const [query, setQuery] = useState("");
  const inputRef = useRef(null);

  const emitValue = (val) => {
    if (isMulti) {
      const arr = Array.isArray(val) ? val : [];
      onChange({
        name,
        value: arr.map((v) => v?.[valueField]),
        obj: arr,
      });
    } else {
      onChange({
        name,
        value: val?.[valueField],
        obj: val,
      });
    }
  };

  useEffect(() => {
    if (defaultValue) emitValue(defaultValue);
  }, []);

  useDidUpdate(() => {
    emitValue(value);
  }, [value]);

  useDidUpdate(() => {
    setValue(isMulti ? [] : {});
  }, [reset]);

  const searchableOptions = useMemo(
    () =>
      (options || [])
        .filter(Boolean)
        .map((item) => ({
          ...item,
          _filterLabel: getOptionLabel(item, labelField, valueField),
        }))
        .filter(
          (item) => item._filterLabel || !isEmptyOptionValue(item?.[valueField])
        ),
    [options, labelField, valueField]
  );

  const filteredItems = useMemo(() => {
    if (!query.trim()) return searchableOptions;
    return searchableOptions.filter(
      (item) =>
        fuzzyMatch(item._filterLabel, query) ||
        fuzzyMatch(item[labelField], query)
    );
  }, [searchableOptions, query, labelField]);

  const isSelected = (item) => {
    const itemValue = item?.[valueField];
    if (isEmptyOptionValue(itemValue)) return false;
    if (isMulti && Array.isArray(value)) {
      return value.some((v) => v?.[valueField] === itemValue);
    }
    return value?.[valueField] === itemValue;
  };

  const toggleItem = (item) => {
    if (item?.disabled) return;
    if (isMulti) {
      const exists = isSelected(item);
      setValue((prev) => {
        const list = Array.isArray(prev) ? prev : [];
        return exists
          ? list.filter((v) => v?.[valueField] !== item[valueField])
          : [...list, item];
      });
    } else {
      setValue((prev) =>
        prev?.[valueField] === item[valueField] ? {} : item
      );
    }
  };

  const selectedLabel = getOptionLabel(value, labelField, valueField);
  const hasSelection = isMulti
    ? Array.isArray(value) && value.length > 0
    : Boolean(selectedLabel);

  return (
    <ResponsiveFilter
      active={hasSelection}
      buttonContent={
        <>
          {Icon && <Icon className="h-3.5 w-3.5" />}
          <span>{title}</span>
          {hasSelection && (
            <>
              <span className="h-3.5 w-px bg-blue-200" />
              {isMulti ? (
                value.length > 2 ? (
                  <Badge color="primary">{value.length}</Badge>
                ) : (
                  <div className="flex items-center gap-1">
                    {value.map((item, idx) => (
                      <Badge key={idx} color="primary">
                        {getOptionLabel(item, labelField, valueField)}
                      </Badge>
                    ))}
                  </div>
                )
              ) : (
                <Badge color="primary">{selectedLabel}</Badge>
              )}
            </>
          )}
        </>
      }
    >
      <div className="flex max-h-80 w-full flex-col sm:w-56">
        <div className="border-b border-slate-100 bg-slate-50/80 p-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={title}
              className="h-8 w-full rounded-lg border border-slate-200 bg-white pr-2.5 pl-8 text-xs text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-1">
          {filteredItems.length === 0 ? (
            <div className="px-3 py-4 text-center text-xs text-slate-400">
              {query ? `Nothing found for "${query}"` : "No data"}
            </div>
          ) : (
            filteredItems.map((item, idx) => {
              const selected = isSelected(item);
              const ItemIcon = typeof item?.icon === "function" ? item.icon : null;
              return (
                <button
                  key={item[valueField] ?? idx}
                  type="button"
                  disabled={Boolean(item?.disabled)}
                  onClick={() => toggleItem(item)}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer",
                    selected
                      ? "bg-blue-50/80 font-medium text-blue-700"
                      : "text-slate-700 hover:bg-slate-100",
                    item?.disabled && "opacity-50 cursor-not-allowed"
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    {showCheckbox && (
                      <Checkbox
                        checked={selected}
                        readOnly
                        color={item?.disabled ? "error" : "primary"}
                        indeterminate={Boolean(item?.disabled)}
                      />
                    )}
                    {ItemIcon && <ItemIcon className="h-3.5 w-3.5 shrink-0" />}
                    {renderPrefix?.(item, selected)}
                    <span className="truncate">{item._filterLabel}</span>
                  </span>
                  {!isMulti && selected && (
                    <Check className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                  )}
                </button>
              );
            })
          )}
        </div>

        {hasSelection && resetOption && (
          <button
            type="button"
            onClick={() => setValue(isMulti ? [] : {})}
            className="border-t border-slate-100 bg-slate-50 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            Clear Filter
          </button>
        )}
      </div>
    </ResponsiveFilter>
  );
};

// ========> Numeric Range Filter
const RangeFilterBox = ({
  title,
  Icon,
  name,
  reset,
  left = {},
  right = {},
  onChange = () => {},
}) => {
  const LeftIcon = left?.icon;
  const RightIcon = right?.icon;

  const [value, setValue] = useState({
    from: left?.defaultValue || "",
    to: right?.defaultValue || "",
  });

  useEffect(() => {
    onChange({ name, value });
  }, []);

  useDidUpdate(() => {
    onChange({ name, value, obj: value });
  }, [value]);

  useDidUpdate(() => {
    setValue({ from: "", to: "" });
  }, [reset]);

  const hasValue = Boolean(value.from || value.to);

  return (
    <ResponsiveFilter
      active={hasValue}
      buttonContent={
        <>
          {Icon && <Icon className="h-3.5 w-3.5" />}
          <span>{title}</span>
          {hasValue && (
            <>
              <span className="h-3.5 w-px bg-blue-200" />
              <span className="font-semibold">
                {value.from ? `From ${value.from}` : ""}
                {value.from && value.to ? " - " : ""}
                {value.to ? `To ${value.to}` : ""}
              </span>
            </>
          )}
        </>
      }
    >
      <div className="w-72">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-3 py-2">
          <p className="truncate text-xs font-semibold text-slate-800">{title}</p>
          {hasValue && (
            <button
              type="button"
              onClick={() => setValue({ from: "", to: "" })}
              className="rounded-lg bg-white px-2 py-1 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100 cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

        <div className="flex gap-2 p-3">
          <div className="relative flex-1">
            {LeftIcon && (
              <LeftIcon className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            )}
            <input
              type="number"
              name="from"
              placeholder={left?.placeholder || "Min"}
              value={value.from || ""}
              onChange={(e) =>
                setValue((prev) => ({ ...prev, from: e.target.value }))
              }
              className={cn(
                "h-8 w-full rounded-lg border border-slate-200 px-2.5 text-xs text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20",
                LeftIcon && "pl-8"
              )}
            />
          </div>
          <div className="relative flex-1">
            {RightIcon && (
              <RightIcon className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            )}
            <input
              type="number"
              name="to"
              placeholder={right?.placeholder || "Max"}
              value={value.to || ""}
              onChange={(e) =>
                setValue((prev) => ({ ...prev, to: e.target.value }))
              }
              className={cn(
                "h-8 w-full rounded-lg border border-slate-200 px-2.5 text-xs text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20",
                RightIcon && "pl-8"
              )}
            />
          </div>
        </div>
      </div>
    </ResponsiveFilter>
  );
};

// ========> Date Filter Box
const DateFilterBox = ({
  name,
  Icon,
  title,
  options,
  resetOption = true,
  reset,
  onChange,
  defaultValue,
  inputReset,
}) => {
  const normalizeDates = (val) => {
    if (!Array.isArray(val)) return [];
    return val.map(parseDateInput).filter(Boolean);
  };

  const [value, setValue] = useState(() => normalizeDates(defaultValue));
  const mode = options?.mode === "range" ? "range" : "single";

  const emitDates = (dates) => {
    if (!Array.isArray(dates) || dates.length === 0) {
      onChange({
        name,
        value: mode === "range" ? {} : undefined,
      });
      return;
    }

    const from = formatDateISO(dates[0]);
    const to = dates.length === 2 ? formatDateISO(dates[1]) : undefined;

    const payload =
      mode === "range"
        ? to
          ? { from, to }
          : { from }
        : from;

    onChange({ name, value: payload });
  };

  useEffect(() => {
    if (defaultValue) emitDates(normalizeDates(defaultValue));
  }, []);

  useDidUpdate(() => {
    emitDates(value);
  }, [value]);

  useDidUpdate(() => {
    if (inputReset) setValue([]);
  }, [inputReset]);

  useDidUpdate(() => {
    setValue([]);
  }, [reset]);

  const hasSelection = Array.isArray(value) && value.length > 0;

  return (
    <ResponsiveFilter
      active={hasSelection}
      buttonContent={
        <>
          {Icon ? (
            <Icon className="h-3.5 w-3.5" />
          ) : (
            <Calendar className="h-3.5 w-3.5" />
          )}
          <span>{title}</span>
          {hasSelection && (
            <>
              <span className="h-3.5 w-px bg-blue-200" />
              <span className="font-semibold">
                {formatDateMedium(value[0])}
                {value[1] ? ` - ${formatDateMedium(value[1])}` : ""}
              </span>
            </>
          )}
        </>
      }
    >
      <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-3 py-2">
        <p className="truncate text-xs font-semibold text-slate-800">{title}</p>
        {hasSelection && resetOption && (
          <button
            type="button"
            onClick={() => setValue([])}
            className="rounded-lg bg-white px-2 py-1 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100 cursor-pointer"
          >
            Clear
          </button>
        )}
      </div>

      <MiniCalendar value={value} mode={mode} onChange={setValue} />
    </ResponsiveFilter>
  );
};

// ========> Main Faceted Filter Bar
const FacedFilter = ({
  className,
  config,
  filters,
  handleFilter,
  states,
  isReset: resetOption = true,
  handleReset = () => {},
  ...rest
}) => {
  const [filter, setFilter] = useState({ ...filters });
  const [isReset, setIsReset] = useState(false);
  const [reset, setReset] = useState(0);
  const [fieldResets, setFieldResets] = useState({});

  const handleChange = (e, onChange, resetFields = []) => {
    if (typeof onChange === "function") onChange(e);

    const fieldsToReset = Array.isArray(resetFields)
      ? resetFields.filter(Boolean)
      : [resetFields].filter(Boolean);

    setFilter((prev) => {
      const data = { ...prev, [e?.name || ""]: e?.value ?? "" };
      fieldsToReset.forEach((field) => {
        data[field] = "";
      });
      return data;
    });

    if (fieldsToReset.length > 0) {
      const resetValue = Date.now();
      setFieldResets((prev) => ({
        ...prev,
        ...Object.fromEntries(fieldsToReset.map((field) => [field, resetValue])),
      }));
    }
  };

  const timeoutRef = useRef(null);

  const onSearch = useCallback(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);

    timeoutRef.current = setTimeout(() => {
      const finalFilter = existedValue(deepCleanNulls(filter));
      if (typeof states?.setState === "function") states.setState(finalFilter);
      setIsReset(Object.keys(finalFilter).length > 0);
      if (typeof handleFilter === "function") handleFilter(finalFilter);
    }, 300);
  }, [filter, handleFilter, states]);

  useDidUpdate(() => {
    onSearch();
  }, [filter]);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  if (!Array.isArray(config) || config.length === 0) {
    return null;
  }

  return (
    <div {...rest} className={cn("flex flex-wrap items-center gap-2", className)}>
      {config.map((input, idx) => {
        const Icon = input.icon || Filter;

        if (input.type === "date") {
          return (
            <DateFilterBox
              key={input.name || idx}
              {...input}
              Icon={Icon}
              onChange={(e) =>
                handleChange(
                  { name: e?.name, value: e?.value || {} },
                  input?.onChange,
                  input?.resetFields
                )
              }
              resetOption={resetOption}
              reset={fieldResets[input.name] || reset}
            />
          );
        }

        if (input.type === "range") {
          return (
            <RangeFilterBox
              key={input.name || idx}
              {...input}
              Icon={Icon}
              onChange={(e) =>
                handleChange(
                  { name: e?.name, value: e?.value || {} },
                  input?.onChange,
                  input?.resetFields
                )
              }
              reset={fieldResets[input.name] || reset}
            />
          );
        }

        if (input.type === "select") {
          return (
            <SelectFilterBox
              key={input.name || idx}
              {...input}
              Icon={Icon}
              resetOption={resetOption}
              onChange={(e) =>
                handleChange(
                  { name: e?.name, value: e?.value ?? "", input: e?.obj },
                  input?.onChange,
                  input?.resetFields
                )
              }
              reset={fieldResets[input.name] || reset}
            />
          );
        }

        return (
          <TextFilterInput
            key={input.name || idx}
            {...input}
            Icon={input.icon}
            reset={fieldResets[input.name] || reset}
            name={input.name ?? ""}
            onChange={(e) =>
              handleChange(
                { name: e.name, value: e.value },
                input?.onChange,
                input?.resetFields
              )
            }
          />
        );
      })}

      {isReset && resetOption ? (
        <button
          type="button"
          onClick={() => {
            setFilter({});
            handleReset();
            setIsReset(false);
            setReset(Date.now());
          }}
          className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-rose-50 px-2.5 text-xs font-medium text-rose-600 ring-1 ring-rose-200/80 transition-colors hover:bg-rose-100 whitespace-nowrap cursor-pointer"
        >
          <RotateCcw className="h-3 w-3" />
          <span>Reset</span>
        </button>
      ) : null}
    </div>
  );
};

export default memo(FacedFilter);
