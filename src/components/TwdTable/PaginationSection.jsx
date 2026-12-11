/* eslint-disable react/prop-types */
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { Skeleton } from "./ui";
import { cn } from "./utils";

function getPageItems(current, total) {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const items = [];
  if (current <= 4) {
    items.push(1, 2, 3, 4, 5, "...", total);
  } else if (current >= total - 3) {
    items.push(1, "...", total - 4, total - 3, total - 2, total - 1, total);
  } else {
    items.push(1, "...", current - 1, current, current + 1, "...", total);
  }
  return items;
}

export function PaginationSection({
  table,
  count = 0,
  limit = 50,
  setLimit,
  setPage,
  loading = false,
  currentPage: controlledCurrentPage,
  totalPages: controlledTotalPages,
  visibleCount = 0,
}) {
  const paginationState = table?.getState?.().pagination || {
    pageIndex: Math.max(0, (controlledCurrentPage || 1) - 1),
    pageSize: limit,
  };
  const totalPages = Math.max(
    1,
    controlledTotalPages ?? table?.getPageCount?.() ?? Math.ceil(count / limit)
  );
  const currentPage = paginationState.pageIndex + 1;
  const pageSize = paginationState.pageSize || limit;

  const limitOptions = Array.from(
    new Set([10, 25, 50, 100, 200, 300, 400, 500, limit].filter(Boolean))
  ).sort((a, b) => a - b);

  if (loading) {
    return (
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2">
          <Skeleton className="h-3 w-10" />
          <Skeleton className="h-7 w-16 rounded-xl" />
          <Skeleton className="h-3 w-12" />
        </div>
        <Skeleton className="h-8 w-44 rounded-xl" />
        <Skeleton className="h-3 w-32" />
      </div>
    );
  }

  const renderedRows = table?.getCoreRowModel?.().rows.length ?? visibleCount;
  const totalCount = Math.max(count, renderedRows);
  const startEntry =
    totalCount === 0 ? 0 : paginationState.pageIndex * pageSize + 1;
  const endEntry =
    totalCount === 0
      ? 0
      : Math.min(
          paginationState.pageIndex * pageSize +
            (table?.getRowModel?.().rows.length ?? visibleCount),
          totalCount
        );

  const goToPage = (nextPage) => {
    const safePage = Math.max(1, Math.min(totalPages, nextPage));
    table?.setPageIndex?.(safePage - 1);
    setPage?.(safePage);
  };

  const pageItems = getPageItems(currentPage, totalPages);

  return (
    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
      <div className="flex items-center gap-2 text-xs text-slate-600">
        <span>Show</span>
        <select
          value={pageSize}
          onChange={(e) => {
            const nextLimit = Number(e.target.value);
            table?.setPageSize?.(nextLimit);
            setLimit?.(nextLimit);
            setPage?.(1);
          }}
          className="h-7 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 outline-none focus:border-blue-500 cursor-pointer"
        >
          {limitOptions.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
        <span>entries</span>
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => goToPage(1)}
          disabled={currentPage <= 1}
          aria-label="First page"
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <ChevronsLeft className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => goToPage(currentPage - 1)}
          disabled={currentPage <= 1}
          aria-label="Previous page"
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>

        {pageItems.map((item, idx) =>
          item === "..." ? (
            <span
              key={`dots-${idx}`}
              className="px-1.5 text-xs text-slate-400 select-none"
            >
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => goToPage(item)}
              className={cn(
                "flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-xs font-medium transition-all tabular-nums cursor-pointer",
                currentPage === item
                  ? "bg-blue-600 text-white shadow-xs"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              )}
            >
              {item}
            </button>
          )
        )}

        <button
          type="button"
          onClick={() => goToPage(currentPage + 1)}
          disabled={currentPage >= totalPages}
          aria-label="Next page"
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => goToPage(totalPages)}
          disabled={currentPage >= totalPages}
          aria-label="Last page"
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <ChevronsRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="text-xs text-slate-500 tabular-nums">
        Showing <span className="font-semibold text-slate-700">{startEntry}</span>{" "}
        – <span className="font-semibold text-slate-700">{endEntry}</span> of{" "}
        <span className="font-semibold text-slate-700">{totalCount}</span> entries
      </div>
    </div>
  );
}
