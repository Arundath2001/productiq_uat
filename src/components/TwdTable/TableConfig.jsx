/* eslint-disable react/prop-types */
import { Columns3, Pin, PinOff } from "lucide-react";
import { Checkbox } from "./ui";
import { ResponsiveFilter } from "./ResponsiveFilter";

export function TableConfig({ table }) {
  const viewType = table.getState().viewType;
  const hiddenColumns = table
    .getAllColumns()
    .filter((col) => col.accessorFn && col.getCanHide());

  if (viewType === "grid" || hiddenColumns.length === 0) return null;

  return (
    <ResponsiveFilter
      align="right"
      buttonContent={
        <>
          <Columns3 className="h-3.5 w-3.5 text-slate-500" />
          <span>Columns</span>
        </>
      }
      classNames={{
        button: "border-solid border-slate-200",
      }}
    >
      <div className="flex w-full flex-col sm:w-64">
        <div className="border-b border-slate-100 bg-slate-50/80 px-3 py-2.5">
          <h3 className="text-xs font-semibold text-slate-800">
            Column Visibility & Pinning
          </h3>
        </div>

        <div className="flex max-h-[50vh] flex-col gap-2 overflow-y-auto px-3 py-3 text-slate-700">
          {hiddenColumns.map((column) => {
            const label =
              column?.columnDef?.label ||
              (typeof column?.columnDef?.header === "string"
                ? column.columnDef.header
                : column.id);

            const isPinned = column.getIsPinned();

            return (
              <div
                key={column.id}
                className="flex items-center justify-between gap-2 rounded-lg px-1 py-0.5 hover:bg-slate-50"
              >
                <Checkbox
                  label={label}
                  checked={column.getIsVisible()}
                  onChange={(e) => {
                    const isChecked = e.target.checked;
                    const currentVisibility = table.getState().columnVisibility;
                    table.setColumnVisibility({
                      ...currentVisibility,
                      [column.id]: isChecked,
                    });
                  }}
                />

                {column.getCanPin() &&
                  (isPinned ? (
                    <button
                      type="button"
                      onClick={() => column.pin(false)}
                      title="Unpin column"
                      className="flex h-6 w-6 items-center justify-center rounded-md text-blue-600 hover:bg-blue-50 cursor-pointer"
                    >
                      <PinOff className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => column.pin("left")}
                        title="Pin left"
                        className="flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                      >
                        <Pin className="h-3.5 w-3.5 -rotate-45" />
                      </button>
                      <button
                        type="button"
                        onClick={() => column.pin("right")}
                        title="Pin right"
                        className="flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                      >
                        <Pin className="h-3.5 w-3.5 rotate-45" />
                      </button>
                    </div>
                  ))}
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => table.resetColumnVisibility()}
          className="border-t border-slate-100 bg-slate-50 py-2 text-xs font-medium text-blue-600 transition-colors hover:bg-slate-100 cursor-pointer"
        >
          Show All Columns
        </button>
      </div>
    </ResponsiveFilter>
  );
}
