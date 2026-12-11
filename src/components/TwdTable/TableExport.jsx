/* eslint-disable react/prop-types */
import { Download, Loader2 } from "lucide-react";
import { cn } from "./utils";

export function TableExport({
  onExport,
  exporting = false,
  loading = false,
  count = 0,
  label = "Export",
  hidden = false,
}) {
  if (hidden || !onExport) return null;

  const isDisabled = exporting || loading || count === 0;

  const tooltip = exporting
    ? "Exporting…"
    : loading
      ? "Loading report data…"
      : count === 0
        ? "No data to export"
        : label;

  return (
    <button
      type="button"
      data-tooltip
      data-tooltip-content={tooltip}
      aria-busy={exporting}
      disabled={isDisabled}
      onClick={isDisabled ? undefined : onExport}
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 shadow-2xs transition-all hover:border-slate-300 hover:bg-slate-50 cursor-pointer",
        isDisabled && "pointer-events-none opacity-50 cursor-not-allowed"
      )}
    >
      <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center">
        {exporting ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
        ) : (
          <Download className="h-3.5 w-3.5 text-slate-500" />
        )}
      </span>
      <span className={cn(exporting && "opacity-75")}>{label}</span>
    </button>
  );
}
