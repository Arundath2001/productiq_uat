/* eslint-disable react-hooks/exhaustive-deps, react/prop-types */
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Search } from "lucide-react";
import { Badge, Checkbox } from "./ui";
import { ResponsiveFilter } from "./ResponsiveFilter";
import { cn, fuzzyMatch, useDidUpdate } from "./utils";

export function FacedtedFilter({
  title,
  options = [],
  labelField = "label",
  valueField = "value",
  Icon,
  renderPrefix,
  searchField = ["label"],
  showCheckbox = true,
  onChange,
  defaultValues = [],
  table,
  name,
  multiple = false,
}) {
  const [selectedValues, setSelectedValues] = useState(multiple ? [] : null);
  const [selectedItems, setSelectedItems] = useState(multiple ? [] : null);

  useEffect(() => {
    setSelectedValues(multiple ? defaultValues : defaultValues[0] ?? null);
    setSelectedItems(
      multiple
        ? options.filter((opt) => defaultValues.includes(opt[valueField]))
        : options.find((opt) => opt[valueField] === defaultValues[0]) ?? null
    );
  }, [options]);

  useDidUpdate(() => {
    const data = { ...(table.filters || {}) };
    if (multiple ? selectedValues?.length > 0 : selectedValues !== null && selectedValues !== undefined) {
      data[name] = selectedValues;
    } else {
      delete data[name];
    }

    if (JSON.stringify(table.filters) !== JSON.stringify(data)) {
      table.setFilters(data);
    }
  }, [selectedValues, options]);

  useDidUpdate(() => {
    if (!(name in (table.filters || {}))) {
      if (multiple ? selectedValues?.length > 0 : selectedValues !== null) {
        setSelectedValues(multiple ? [] : null);
        setSelectedItems(multiple ? [] : null);
        onChange?.(multiple ? [] : null, multiple ? [] : null);
      }
    }
  }, [table.filters]);

  const hasSelection = multiple
    ? Array.isArray(selectedItems) && selectedItems.length > 0
    : Boolean(selectedItems);

  return (
    <ResponsiveFilter
      active={hasSelection}
      buttonContent={
        <>
          {Icon && <Icon className="h-3.5 w-3.5" />}
          <span>{title}</span>

          {multiple && selectedItems?.length > 0 && (
            <>
              <span className="h-3.5 w-px bg-blue-200" />
              <Badge color="primary" className="lg:hidden">
                {selectedItems.length}
              </Badge>
              {selectedItems.length > 2 ? (
                <Badge color="primary" className="hidden lg:inline-flex">
                  {selectedItems.length} selected
                </Badge>
              ) : (
                <div className="hidden gap-1 lg:flex">
                  {selectedItems.map((val) => (
                    <Badge key={val[valueField]} color="primary" className="gap-1">
                      {val.icon && <val.icon className="h-3 w-3" />}
                      <span>{val[labelField]}</span>
                    </Badge>
                  ))}
                </div>
              )}
            </>
          )}

          {!multiple && selectedItems && (
            <>
              <span className="h-3.5 w-px bg-blue-200" />
              <Badge color="primary" className="gap-1">
                {selectedItems.icon && <selectedItems.icon className="h-3 w-3" />}
                <span>{selectedItems[labelField]}</span>
              </Badge>
            </>
          )}
        </>
      }
    >
      <ComboboxFilter
        selectedValues={selectedValues}
        selectedItems={selectedItems}
        setSelectedValues={setSelectedValues}
        setSelectedItems={setSelectedItems}
        title={title}
        options={options}
        searchField={searchField}
        labelField={labelField}
        valueField={valueField}
        renderPrefix={renderPrefix}
        showCheckbox={showCheckbox}
        onChange={onChange}
        multiple={multiple}
      />
    </ResponsiveFilter>
  );
}

function ComboboxFilter({
  selectedValues,
  selectedItems,
  setSelectedValues,
  setSelectedItems,
  onChange,
  searchField = ["label"],
  title,
  options,
  labelField,
  valueField,
  renderPrefix,
  showCheckbox,
  multiple = true,
}) {
  const inputRef = useRef(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const filteredItems = useMemo(() => {
    if (!query.trim()) return options;
    return options.filter((item) =>
      searchField.some((field) => fuzzyMatch(item?.[field] ?? item?.[labelField], query))
    );
  }, [options, query, searchField, labelField]);

  const isSelected = (item) => {
    const val = item?.[valueField];
    if (multiple) {
      return Array.isArray(selectedItems)
        ? selectedItems.some((s) => s?.[valueField] === val)
        : false;
    }
    return selectedItems?.[valueField] === val;
  };

  const toggleItem = (item) => {
    if (multiple) {
      const exists = isSelected(item);
      const nextItems = exists
        ? (selectedItems || []).filter((s) => s[valueField] !== item[valueField])
        : [...(selectedItems || []), item];
      const nextValues = nextItems.map((i) => i[valueField]);
      setSelectedValues(nextValues);
      setSelectedItems(nextItems);
      onChange?.(nextValues, nextItems);
    } else {
      const nextItem = isSelected(item) ? null : item;
      const nextVal = nextItem?.[valueField] ?? null;
      setSelectedValues(nextVal);
      setSelectedItems(nextItem);
      onChange?.(nextVal, nextItem);
    }
  };

  return (
    <div className="flex max-h-80 w-full flex-col sm:w-56">
      <div className="border-b border-slate-100 bg-slate-50/80 p-2">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${title}...`}
            className="h-8 w-full rounded-lg border border-slate-200 bg-white pr-2.5 pl-8 text-xs text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-1">
        {filteredItems.length === 0 ? (
          <div className="px-3 py-4 text-center text-xs text-slate-400">
            {query ? `Nothing found for "${query}"` : "No options"}
          </div>
        ) : (
          filteredItems.map((item, idx) => {
            const selected = isSelected(item);
            const ItemIcon = item.icon;
            return (
              <button
                key={item[valueField] ?? idx}
                type="button"
                onClick={() => toggleItem(item)}
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer",
                  selected
                    ? "bg-blue-50/80 font-medium text-blue-700"
                    : "text-slate-700 hover:bg-slate-100"
                )}
              >
                <span className="flex min-w-0 items-center gap-2">
                  {showCheckbox && multiple && (
                    <Checkbox checked={selected} readOnly />
                  )}
                  {ItemIcon && <ItemIcon className="h-3.5 w-3.5 shrink-0" />}
                  {renderPrefix?.(item, selected)}
                  <span className="truncate">{item[labelField]}</span>
                </span>
                {!multiple && selected && (
                  <Check className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                )}
              </button>
            );
          })
        )}
      </div>

      {(multiple ? selectedValues?.length > 0 : selectedValues !== null) && (
        <button
          type="button"
          onClick={() => {
            setSelectedValues(multiple ? [] : null);
            setSelectedItems(multiple ? [] : null);
            onChange?.(multiple ? [] : null, multiple ? [] : null);
          }}
          className="border-t border-slate-100 bg-slate-50 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
        >
          Clear Filter
        </button>
      )}
    </div>
  );
}
