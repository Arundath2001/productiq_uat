/* eslint-disable react/prop-types */
import { Fragment } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Inbox } from "lucide-react";
import { CircleProgress, Skeleton } from "./ui";
import { cn } from "./utils";

const getRowClassName = (row) => {
  if (row.original?._table_row_class) return row.original._table_row_class;
  return "";
};

const renderExpandedRow = ({ expandedAction, row }) => {
  if (typeof expandedAction?.children === "function") {
    return expandedAction.children({
      isOpen: row.getIsExpanded(),
      close: () => row.toggleExpanded(false),
      doc: row.original,
    });
  }
  return expandedAction ?? null;
};

function SortIndicator({ sorted }) {
  if (sorted === "asc") {
    return <ArrowUp className="h-3.5 w-3.5 text-blue-600 shrink-0" />;
  }
  if (sorted === "desc") {
    return <ArrowDown className="h-3.5 w-3.5 text-blue-600 shrink-0" />;
  }
  return <ArrowUpDown className="h-3 w-3 text-slate-400 opacity-70 shrink-0" />;
}

const ListView = ({
  flexRender,
  table,
  columns,
  classNames = {},
  loading = false,
  skeletonRows = 10,
  loadingOverlay = true,
  showOverlay = false,
}) => {
  const tableSettings = table.getState().tableSettings;
  const expandedRowActions = table.getState().expandedRowActions || {};
  const visibleColumns = table
    .getVisibleLeafColumns()
    .filter((col) => !col.columnDef.isHiddenColumn);

  const cellPad = tableSettings.enableRowDense ? "px-3.5 py-2.5" : "px-4 py-3.5";
  const headPad = tableSettings.enableRowDense ? "px-3.5 py-3" : "px-4 py-3.5";

  const rows = table.getRowModel().rows || [];

  return (
    <div
      className={cn(
        "relative w-full grow overflow-x-auto rounded-xl border border-slate-200/90 shadow-2xs",
        showOverlay && loadingOverlay && "overflow-hidden"
      )}
    >
      {showOverlay && loadingOverlay && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-white/65 backdrop-blur-[1.5px] transition-opacity">
          <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-2 shadow-md">
            <CircleProgress size={20} strokeWidth={3} color="primary" isIndeterminate />
            <span className="text-xs font-semibold text-slate-700">Updating...</span>
          </div>
        </div>
      )}

      <table className="w-full border-collapse text-left">
        <thead className="sticky top-0 z-10 border-b border-slate-200 bg-white">
          {table.getHeaderGroups().map((headerGroup) => (
            <tr key={headerGroup.id} className={classNames?.tr}>
              {headerGroup.headers.map((header) => {
                const pinned = header.column.getCanPin()
                  ? header.column.getIsPinned()
                  : false;
                const canSort = header.column.getCanSort();

                return (
                  <th
                    key={header.id}
                    className={cn(
                      headPad,
                      "border-x border-slate-200 first:border-l-0 last:border-r-0 text-[11px] font-semibold uppercase tracking-wider text-slate-600 whitespace-nowrap select-none",
                      pinned === "left" &&
                      "sticky left-0 z-20 bg-slate-100 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.08)]",
                      pinned === "right" &&
                      "sticky right-0 z-20 bg-slate-100 shadow-[-2px_0_6px_-2px_rgba(15,23,42,0.08)]",
                      header.column.columnDef.className,
                      classNames?.th
                    )}
                  >
                    {canSort ? (
                      <button
                        type="button"
                        onClick={header.column.getToggleSortingHandler()}
                        className="inline-flex w-full items-center justify-between gap-2 text-left hover:text-slate-800 transition-colors cursor-pointer"
                      >
                        <span className="truncate">
                          {header.isPlaceholder
                            ? null
                            : flexRender(
                              header.column.columnDef.header,
                              header.getContext()
                            )}
                        </span>
                        <SortIndicator sorted={header.column.getIsSorted()} />
                      </button>
                    ) : header.isPlaceholder ? null : (
                      flexRender(
                        header.column.columnDef.header,
                        header.getContext()
                      )
                    )}
                  </th>
                );
              })}
            </tr>
          ))}
        </thead>

        <tbody className="divide-y divide-slate-100">
          {loading ? (
            Array.from({ length: skeletonRows }).map((_, rowIdx) => (
              <tr key={`skeleton-row-${rowIdx}`}>
                {visibleColumns.map((col) => (
                  <td key={`${col.id}-${rowIdx}`} className={cellPad}>
                    <Skeleton className="h-4 w-full rounded-md" />
                  </td>
                ))}
              </tr>
            ))
          ) : rows.length > 0 ? (
            rows.map((row) => {
              const isSelected = row.getIsSelected();
              const isExpanded = row.getIsExpanded();
              const visibleCells = row
                .getVisibleCells()
                .filter((cell) => !cell.column.columnDef.isHiddenColumn);

              return (
                <Fragment key={row.id}>
                  <tr
                    className={cn(
                      "group/tr transition-colors hover:bg-blue-50/35",
                      isSelected &&
                      "bg-blue-50/60 shadow-[inset_3px_0_0_#2563eb]",
                      isExpanded && "bg-slate-50/60",
                      getRowClassName(row),
                      classNames?.tr
                    )}
                  >
                    {visibleCells.map((cell) => {
                      const pinned = cell.column.getCanPin()
                        ? cell.column.getIsPinned()
                        : false;

                      const { id, columnDef } = cell.column;
                      const value = cell.getValue?.();
                      const context = cell.getContext();
                      const rendered = flexRender(columnDef.cell, context);

                      const headerLabel =
                        typeof columnDef.header === "function"
                          ? flexRender(columnDef.header, context)
                          : columnDef.header;

                      const skipColumn = ["serialNumber", "select"].includes(id);
                      const skipHeader = ["actions"].includes(
                        String(headerLabel || "").toLowerCase()
                      );
                      const isEmpty =
                        value === null || value === undefined || value === "";

                      return (
                        <td
                          key={cell.id}
                          className={cn(
                            "group/td relative text-xs text-slate-700 align-middle",
                            cellPad,
                            pinned === "left" &&
                            "sticky left-0 z-10 bg-white group-hover/tr:bg-blue-50/90 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.08)]",
                            pinned === "right" &&
                            "sticky right-0 z-10 bg-white group-hover/tr:bg-blue-50/90 shadow-[-2px_0_6px_-2px_rgba(15,23,42,0.08)]",
                            columnDef.className,
                            classNames?.td
                          )}
                        >
                          {!skipColumn && !skipHeader && !columnDef.hasCustomRender && isEmpty ? (
                            <span className="text-slate-300 select-none">----</span>
                          ) : (
                            rendered
                          )}
                        </td>
                      );
                    })}
                  </tr>

                  {isExpanded && (
                    <tr>
                      <td
                        colSpan={visibleCells.length}
                        className="bg-slate-50/80 px-5 py-4 border-b border-slate-200/80 shadow-inner"
                      >
                        {renderExpandedRow({
                          expandedAction: expandedRowActions[row.id],
                          row,
                        })}
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })
          ) : (
            <tr>
              <td
                colSpan={visibleColumns.length || columns?.length || 1}
                className="px-4 py-14 text-center"
              >
                <div className="mx-auto flex max-w-xs flex-col items-center gap-2 text-slate-400">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                    <Inbox className="h-5 w-5" />
                  </div>
                  <p className="text-sm font-medium text-slate-600">
                    No records found
                  </p>
                  <p className="text-xs text-slate-400">
                    {Object.keys(table.getState().filters || {}).length > 0
                      ? "Try adjusting or resetting your active filters."
                      : "Records will appear here once available."}
                  </p>
                </div>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
};

export default ListView;
