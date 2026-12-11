/* eslint-disable react/prop-types */
import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn, useClickOutside, useIsMobile } from "./utils";

export function ResponsiveFilter({
  children,
  buttonContent,
  align = "left",
  classNames = {},
  active = false,
}) {
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useClickOutside(rootRef, () => setOpen(false), open && !isMobile);

  return (
    <div ref={rootRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          "inline-flex h-8 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-medium whitespace-nowrap transition-all cursor-pointer",
          open
            ? "border-blue-500 bg-blue-50/70 text-blue-700 ring-2 ring-blue-500/20"
            : active
              ? "border-blue-200 bg-blue-50/50 text-blue-700 hover:border-blue-300"
              : "border-dashed border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50",
          classNames?.button
        )}
      >
        {buttonContent}
      </button>

      {open &&
        (isMobile ? (
          createPortal(
            <div className="fixed inset-0 z-[100] flex items-end">
              <div
                className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
                onClick={() => setOpen(false)}
              />
              <div className="relative z-[101] flex max-h-[82vh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl">
                <div className="flex items-center justify-end border-b border-slate-100 px-3 py-2">
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="overflow-y-auto p-3">{children}</div>
              </div>
            </div>,
            document.body
          )
        ) : (
          <div
            className={cn(
              "absolute z-50 mt-2 w-fit min-w-[220px] rounded-2xl border border-slate-200 bg-white shadow-xl ring-1 ring-slate-900/5 overflow-hidden",
              align === "right" ? "right-0" : "left-0"
            )}
          >
            {children}
          </div>
        ))}
    </div>
  );
}
