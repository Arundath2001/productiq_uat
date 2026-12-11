/* eslint-disable react/prop-types */
import { Fragment, useRef, useState } from "react";
import { ArrowRightCircle, MoreHorizontal, Trash2, X } from "lucide-react";
import { cn, useClickOutside } from "./utils";

export function SelectedRowsActions({ table, selectableOptions = [] }) {
  const [master, setMaster] = useState({ selected: {} });
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useClickOutside(menuRef, () => setMenuOpen(false), menuOpen);

  const show = table.getIsSomeRowsSelected() || table.getIsAllRowsSelected();
  if (!show) return null;

  const buttons = selectableOptions.slice(0, 3);
  const menus = selectableOptions.length > 3 ? selectableOptions.slice(3) : [];
  const selectedRows = table.getSelectedRowModel().rows;

  const handleClick = (btn) => {
    const selectedObj = [];
    const ids = [];
    selectedRows.forEach(({ original }) => {
      if (original?._id) ids.push(original._id);
      selectedObj.push(original);
    });

    if (typeof btn.onClick === "function") {
      btn.onClick({ ids, doc: selectedObj, data: master, table });
    }
    setMenuOpen(false);
  };

  return (
    <div className="mt-2 rounded-xl bg-slate-900 px-4 py-2.5 text-white shadow-md sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs">
          <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-blue-500 px-2 font-semibold text-white tabular-nums">
            {selectedRows.length}
          </span>
          <span className="font-medium text-slate-200">
            Selected{" "}
            <span className="hidden text-slate-400 sm:inline">
              of {table.getCoreRowModel().rows.length} rows
            </span>
          </span>
          <button
            type="button"
            onClick={() => table.resetRowSelection()}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-slate-400 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-3 w-3" />
            <span>Clear</span>
          </button>
        </div>

        <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
          {buttons.map((btn, idx) => {
            if (btn.type === "select") {
              const currentVal =
                master.selected?.[btn.name]?.value ??
                btn.selected?.value ??
                btn.selected ??
                "";

              return (
                <select
                  key={idx}
                  name={btn.name || "select-action"}
                  value={currentVal}
                  disabled={selectedRows.length <= 0}
                  onChange={(e) => {
                    const selectedOpt =
                      (btn.options || []).find(
                        (opt) => String(opt.value) === e.target.value
                      ) || {
                        value: e.target.value,
                        label: e.target.value,
                        name: btn.name,
                      };
                    const payload = { ...selectedOpt, name: btn.name };
                    if (typeof btn.onChange === "function") {
                      btn.onChange(payload);
                    } else {
                      setMaster((prev) => ({
                        ...prev,
                        [btn.name]: selectedOpt.value,
                        selected: {
                          ...prev.selected,
                          [btn.name]: payload,
                        },
                      }));
                    }
                  }}
                  className={cn(
                    "h-8 rounded-xl border border-slate-700 bg-slate-800 px-3 text-xs font-medium text-white outline-none focus:border-blue-500 cursor-pointer",
                    btn.className
                  )}
                >
                  <option value="">{btn.placeholder || btn.label || "Select..."}</option>
                  {(btn.options || []).map((opt, oIdx) => (
                    <option key={opt.value ?? oIdx} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              );
            }

            const Icon = btn.icon
              ? btn.icon
              : btn.type === "delete"
                ? Trash2
                : ArrowRightCircle;

            return (
              <button
                key={idx}
                type="button"
                disabled={selectedRows.length <= 0}
                onClick={() => handleClick(btn)}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-xl px-3 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50",
                  btn.type === "delete"
                    ? "bg-rose-600 text-white hover:bg-rose-700"
                    : "bg-blue-600 text-white hover:bg-blue-700",
                  btn.className
                )}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden whitespace-nowrap sm:inline">
                  {btn?.label || ""}
                </span>
              </button>
            );
          })}

          {menus.length > 0 && (
            <div ref={menuRef} className="relative inline-block">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-slate-800 px-3 text-xs font-medium text-slate-100 hover:bg-slate-700 cursor-pointer"
              >
                <MoreHorizontal className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">More</span>
              </button>

              {menuOpen && (
                <div className="absolute right-0 bottom-full z-50 mb-2 w-44 rounded-xl border border-slate-200 bg-white p-1 text-slate-700 shadow-xl">
                  {menus.map((menu, idx) => {
                    const Icon = menu?.icon || ArrowRightCircle;
                    return (
                      <Fragment key={idx}>
                        <button
                          type="button"
                          onClick={() => handleClick(menu)}
                          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium hover:bg-slate-100 cursor-pointer"
                        >
                          <Icon className="h-3.5 w-3.5 text-slate-500" />
                          <span>{menu?.label || ""}</span>
                        </button>
                      </Fragment>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
