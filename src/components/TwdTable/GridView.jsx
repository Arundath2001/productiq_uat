/* eslint-disable react/prop-types */
import { Inbox } from "lucide-react";
import { Card } from "../ui/Card";
import { CircleProgress, Skeleton } from "./ui";
import { cn } from "./utils";

const GridView = ({
  table,
  loading = false,
  skeletonCount = 8,
  loadingOverlay = true,
  showOverlay = false,
  children,
  flexRender,
  lineCards = false,
  unwrappedCards = false,
}) => {
  const rows = table.getRowModel().rows || [];

  return (
    <div className={lineCards ? "relative" : "relative p-4 sm:p-5"}>
      {showOverlay && loadingOverlay && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-white/65 backdrop-blur-[1.5px]">
          <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-2 shadow-md">
            <CircleProgress size={20} strokeWidth={3} color="primary" isIndeterminate />
            <span className="text-xs font-semibold text-slate-700">Updating...</span>
          </div>
        </div>
      )}

      <div className={lineCards ? "grid grid-cols-1 gap-2.5" : "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"}>
        {loading ? (
          Array.from({ length: skeletonCount }).map((_, idx) => (
            <div
              key={`grid-skeleton-${idx}`}
              className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs"
            >
              <Skeleton className="h-4 w-3/4 rounded" />
              <Skeleton className="mt-3 h-3.5 w-5/6 rounded" />
              <Skeleton className="mt-2 h-3.5 w-2/3 rounded" />
            </div>
          ))
        ) : rows.length > 0 ? (
          rows.map((row) => (
            <GridItem key={row.id} row={row} flexRender={flexRender} unwrapped={unwrappedCards}>
              {children}
            </GridItem>
          ))
        ) : (
          <div className="col-span-full py-14 text-center">
            <div className="mx-auto flex max-w-xs flex-col items-center gap-2 text-slate-400">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100">
                <Inbox className="h-5 w-5" />
              </div>
              <p className="text-sm font-medium text-slate-600">No results.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

function GridItem({ row, children, flexRender, unwrapped }) {
  const columnData = row.getAllCells().reduce((acc, cell) => {
    const { column } = cell;
    const context = cell.getContext();
    acc[column.id] = flexRender(column.columnDef.cell, context);
    return acc;
  }, {});

  const doc = row.original;
  if (unwrapped) return typeof children === "function" ? children({ doc, column: columnData, row }) : children;

  return (
    <Card
      className={cn(
        "rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs transition-all hover:border-slate-300 hover:shadow-md",
        row.getIsSelected() && "border-blue-500 ring-2 ring-blue-500/25"
      )}
    >
      {typeof children === "function"
        ? children({ doc, column: columnData, row })
        : children}
    </Card>
  );
}

export default GridView;
