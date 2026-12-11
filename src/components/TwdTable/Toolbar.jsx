/* eslint-disable react/prop-types */
import { useEffect, useRef } from "react";
import {
  LayoutGrid,
  List,
  // Maximize2,
  // Minimize2,
  // Rows3,
  // Rows4,
} from "lucide-react";
import { TableConfig } from "./TableConfig";
import { TableExport } from "./TableExport";
import FacedFilter from "./FacedFilter";
import { cn } from "./utils";

export function Toolbar({
  table,
  filters,
  setFilters,
  facedFilter: options,
  handleReset,
  export: exportConfig = null,
  loading = false,
  count = 0,
}) {
  const tabs = table.options.meta.tabs;

  return (
    <div className="flex flex-col gap-3 bg-transparent pb-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
          {tabs?.options && (
            <TabConfig tabs={tabs} filters={filters} setFilters={setFilters} />
          )}

          {options?.length > 0 && (
            <FacedFilter
              handleReset={handleReset}
              filters={filters}
              handleFilter={setFilters}
              config={options}
              table={table}
            />
          )}
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-2">
          <TableConfig table={table} />
          {exportConfig ? (
            <TableExport {...exportConfig} loading={loading} count={count} />
          ) : null}
          {/* <Settings table={table} /> */}
          <ViewTypeSelect table={table} />
        </div>
      </div>
    </div>
  );
}

function TabConfig({ tabs, filters, setFilters }) {
  const buttonRefs = useRef([]);
  const selectedValue = String(filters?.[tabs?.filter] || "").toLowerCase();

  useEffect(() => {
    const selectedIdx = tabs?.options?.findIndex(
      (t) => String(t.value).toLowerCase() === selectedValue
    );
    if (selectedIdx >= 0 && buttonRefs.current[selectedIdx]) {
      buttonRefs.current[selectedIdx].scrollIntoView({
        behavior: "smooth",
        inline: "center",
        block: "nearest",
      });
    }
  }, [selectedValue, tabs?.options]);

  return (
    <div className="inline-flex max-w-full overflow-x-auto rounded-xl bg-slate-100/90 p-1 ring-1 ring-slate-200/60">
      <div className="flex items-center gap-1">
        {tabs?.options?.map((tab, idx) => {
          const isSelected =
            String(tab.value).toLowerCase() === selectedValue;

          return (
            <button
              key={tab.value ?? idx}
              type="button"
              ref={(el) => (buttonRefs.current[idx] = el)}
              onClick={() => {
                setFilters((prev) => ({
                  ...prev,
                  [tabs.filter]: tab.value,
                }));
              }}
              className={cn(
                "h-7 min-w-[90px] max-w-[140px] truncate rounded-lg px-3 text-xs font-medium capitalize transition-all cursor-pointer",
                isSelected
                  ? "bg-white text-slate-900 shadow-xs ring-1 ring-slate-200/70"
                  : "text-slate-500 hover:text-slate-800"
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ViewTypeSelect({ table }) {
  const setViewType = table.options.meta.setViewType;
  const viewType = table.getState().viewType;
  const isChildren = table.options.meta.isChildren;

  if (!isChildren || table.options.meta.showViewSwitcher === false) return null;

  return (
    <div className="inline-flex items-center rounded-xl bg-slate-100 p-1 ring-1 ring-slate-200/70">
      <button
        type="button"
        title="List View"
        onClick={() => setViewType("list")}
        className={cn(
          "flex h-6 w-7 items-center justify-center rounded-lg transition-all cursor-pointer",
          viewType === "list"
            ? "bg-white text-blue-600 shadow-2xs"
            : "text-slate-500 hover:text-slate-800"
        )}
      >
        <List className="h-3.5 w-3.5" />
      </button>

      <button
        type="button"
        title="Grid View"
        onClick={() => setViewType("grid")}
        className={cn(
          "flex h-6 w-7 items-center justify-center rounded-lg transition-all cursor-pointer",
          viewType === "grid"
            ? "bg-white text-blue-600 shadow-2xs"
            : "text-slate-500 hover:text-slate-800"
        )}
      >
        <LayoutGrid className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

/*
function Settings({ table }) {
  const setTableSettings = table.options.meta.setTableSettings;
  const tableSettings = table.getState().tableSettings;
  const viewType = table.getState().viewType;
  const settings = table.options.meta.settings;

  if (!settings) return null;

  return (
    <div className="inline-flex items-center gap-0.5 rounded-xl bg-slate-100 p-1 ring-1 ring-slate-200/70">
      <button
        type="button"
        title={tableSettings.enableFullScreen ? "Exit Full Screen" : "Full Screen"}
        onClick={() =>
          setTableSettings((prev) => ({
            ...prev,
            enableFullScreen: !prev.enableFullScreen,
          }))
        }
        className={cn(
          "flex h-6 w-7 items-center justify-center rounded-lg transition-all cursor-pointer",
          tableSettings.enableFullScreen
            ? "bg-white text-blue-600 shadow-2xs"
            : "text-slate-500 hover:text-slate-800"
        )}
      >
        {tableSettings.enableFullScreen ? (
          <Minimize2 className="h-3.5 w-3.5" />
        ) : (
          <Maximize2 className="h-3.5 w-3.5" />
        )}
      </button>

      {viewType === "list" && (
        <button
          type="button"
          title={tableSettings.enableRowDense ? "Comfortable Rows" : "Compact Rows"}
          onClick={() =>
            setTableSettings((prev) => ({
              ...prev,
              enableRowDense: !prev.enableRowDense,
            }))
          }
          className={cn(
            "flex h-6 w-7 items-center justify-center rounded-lg transition-all cursor-pointer",
            tableSettings.enableRowDense
              ? "bg-white text-blue-600 shadow-2xs"
              : "text-slate-500 hover:text-slate-800"
          )}
        >
          {tableSettings.enableRowDense ? (
            <Rows4 className="h-3.5 w-3.5" />
          ) : (
            <Rows3 className="h-3.5 w-3.5" />
          )}
        </button>
      )}
    </div>
  );
}
*/
