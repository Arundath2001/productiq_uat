/* eslint-disable react/prop-types */
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Check, Minus, X } from "lucide-react";
import { cn, ensureString } from "./utils";

/**
 * Highlights matching query terms inside text.
 */
export function Highlight({ children, query }) {
  const text = ensureString(children);
  const queries = Array.isArray(query) ? query : [query];
  const validQueries = queries
    .map((q) => ensureString(q).trim())
    .filter(Boolean);

  if (!text || validQueries.length === 0) {
    return <>{text}</>;
  }

  const escaped = validQueries
    .map((q) => q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|");
  const regex = new RegExp(`(${escaped})`, "gi");
  const parts = text.split(regex);

  return (
    <>
      {parts.map((part, idx) => {
        const isMatch = validQueries.some(
          (q) => part.toLowerCase() === q.toLowerCase()
        );
        return isMatch ? (
          <mark
            key={idx}
            className="rounded bg-amber-200/80 px-0.5 text-slate-900"
          >
            {part}
          </mark>
        ) : (
          <span key={idx}>{part}</span>
        );
      })}
    </>
  );
}

const COLOR_STYLES = {
  neutral: {
    soft: "bg-slate-100 text-slate-700 ring-slate-200/80",
    solid: "bg-slate-700 text-white ring-slate-700",
    outlined: "bg-white text-slate-700 ring-slate-300",
    dot: "bg-slate-400",
  },
  primary: {
    soft: "bg-blue-50 text-blue-700 ring-blue-200/80",
    solid: "bg-blue-600 text-white ring-blue-600",
    outlined: "bg-white text-blue-700 ring-blue-300",
    dot: "bg-blue-500",
  },
  secondary: {
    soft: "bg-indigo-50 text-indigo-700 ring-indigo-200/80",
    solid: "bg-indigo-600 text-white ring-indigo-600",
    outlined: "bg-white text-indigo-700 ring-indigo-300",
    dot: "bg-indigo-500",
  },
  info: {
    soft: "bg-sky-50 text-sky-700 ring-sky-200/80",
    solid: "bg-sky-600 text-white ring-sky-600",
    outlined: "bg-white text-sky-700 ring-sky-300",
    dot: "bg-sky-500",
  },
  success: {
    soft: "bg-emerald-50 text-emerald-700 ring-emerald-200/80",
    solid: "bg-emerald-600 text-white ring-emerald-600",
    outlined: "bg-white text-emerald-700 ring-emerald-300",
    dot: "bg-emerald-500",
  },
  warning: {
    soft: "bg-amber-50 text-amber-700 ring-amber-200/80",
    solid: "bg-amber-500 text-white ring-amber-500",
    outlined: "bg-white text-amber-700 ring-amber-300",
    dot: "bg-amber-500",
  },
  error: {
    soft: "bg-rose-50 text-rose-700 ring-rose-200/80",
    solid: "bg-rose-600 text-white ring-rose-600",
    outlined: "bg-white text-rose-700 ring-rose-300",
    dot: "bg-rose-500",
  },
};

export function Badge({
  children,
  color = "neutral",
  variant = "soft",
  dot = false,
  className = "",
  ...props
}) {
  const palette = COLOR_STYLES[color] || COLOR_STYLES.neutral;
  const style = palette[variant] || palette.soft;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset transition-colors",
        style,
        className
      )}
      {...props}
    >
      {dot && (
        <span className={cn("h-1.5 w-1.5 rounded-full", palette.dot)} />
      )}
      {children}
    </span>
  );
}

const AVATAR_COLORS = [
  "bg-blue-100 text-blue-700",
  "bg-emerald-100 text-emerald-700",
  "bg-violet-100 text-violet-700",
  "bg-amber-100 text-amber-700",
  "bg-rose-100 text-rose-700",
  "bg-cyan-100 text-cyan-700",
];

function getInitials(name) {
  const str = String(name || "").trim();
  if (!str) return "?";
  if (str.startsWith("+")) return str;
  const parts = str.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ""}${parts[1][0] || ""}`.toUpperCase();
}

export function Avatar({
  src,
  name = "",
  size = 9,
  className = "",
  title,
}) {
  const [imgError, setImgError] = useState(false);

  const pxSize = size * 4;
  const colorIdx =
    String(name)
      .split("")
      .reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % AVATAR_COLORS.length;

  return (
    <div
      title={title || name}
      style={{ width: pxSize, height: pxSize }}
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl font-semibold select-none ring-2 ring-white shadow-xs",
        !src || imgError ? AVATAR_COLORS[colorIdx] : "bg-slate-100",
        className
      )}
    >
      {src && !imgError ? (
        <img
          src={src}
          alt={name || "Avatar"}
          onError={() => setImgError(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="text-xs leading-none">{getInitials(name)}</span>
      )}
    </div>
  );
}

export function Checkbox({
  checked = false,
  indeterminate = false,
  disabled = false,
  onChange,
  label,
  color = "primary",
  className = "",
  readOnly = false,
}) {
  const isError = color === "error";
  const isActive = checked || indeterminate;

  const Wrapper = readOnly ? "span" : "label";

  return (
    <Wrapper
      className={cn(
        "inline-flex items-center gap-2 select-none",
        disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer",
        readOnly && "pointer-events-none",
        className
      )}
    >
      <span className="relative inline-flex items-center justify-center">
        {!readOnly && (
          <input
            type="checkbox"
            checked={Boolean(checked)}
            disabled={disabled}
            onChange={onChange}
            className="peer sr-only"
          />
        )}
        <span
          className={cn(
            "flex h-4 w-4 items-center justify-center rounded-[5px] border transition-all",
            isActive
              ? isError
                ? "border-rose-600 bg-rose-600 text-white"
                : "border-blue-600 bg-blue-600 text-white shadow-xs"
              : "border-slate-300 bg-white hover:border-slate-400"
          )}
        >
          {indeterminate ? (
            <Minus className="h-3 w-3 stroke-[2.5]" />
          ) : checked ? (
            <Check className="h-3 w-3 stroke-[2.5]" />
          ) : null}
        </span>
      </span>
      {label ? (
        <span className="text-xs font-medium text-slate-700 truncate">
          {label}
        </span>
      ) : null}
    </Wrapper>
  );
}

const PROGRESS_COLORS = {
  neutral: "text-slate-400",
  success: "text-emerald-500",
  warning: "text-amber-500",
  info: "text-sky-500",
  primary: "text-blue-600",
};

export function CircleProgress({
  value = 0,
  size = 44,
  strokeWidth = 4,
  color = "primary",
  isIndeterminate = false,
  children,
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      style={{ width: size, height: size }}
      className="relative inline-flex items-center justify-center"
    >
      <svg
        width={size}
        height={size}
        className={cn("-rotate-90", isIndeterminate && "animate-spin")}
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-slate-200"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={isIndeterminate ? circumference * 0.7 : offset}
          strokeLinecap="round"
          className={cn(
            "transition-all duration-300",
            PROGRESS_COLORS[color] || PROGRESS_COLORS.primary
          )}
        />
      </svg>
      {children ? (
        <div className="absolute inset-0 flex items-center justify-center">
          {children}
        </div>
      ) : null}
    </div>
  );
}

export function Skeleton({ className = "" }) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-md bg-gradient-to-r from-slate-200/80 via-slate-100 to-slate-200/80",
        className
      )}
    />
  );
}

/**
 * Built-in Slide-Over Drawer for row actions with `action.drawer`.
 */
export function Drawer({ show, onClose, position = "right", children }) {
  useEffect(() => {
    if (!show) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [show, onClose]);

  if (!show) return null;

  const positionClasses =
    position === "left"
      ? "inset-y-0 left-0 w-full max-w-md border-r"
      : position === "top"
        ? "inset-x-0 top-0 max-h-[85vh] border-b"
        : position === "bottom"
          ? "inset-x-0 bottom-0 max-h-[85vh] border-t"
          : "inset-y-0 right-0 w-full max-w-md border-l";

  return createPortal(
    <div className="fixed inset-0 z-[100] flex">
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
      />
      <div
        className={cn(
          "fixed z-[101] flex flex-col border-slate-200 bg-white shadow-2xl overflow-y-auto",
          positionClasses
        )}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close drawer"
          className="absolute top-3 right-3 z-10 flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
        <div className="p-5">{children}</div>
      </div>
    </div>,
    document.body
  );
}

/**
 * Built-in Confirm Modal for row actions with `action.dialog`.
 */
export function ConfirmDialog({ dialog, onConfirm, onCancel }) {
  const [loading, setLoading] = useState(false);

  if (!dialog) return null;

  const pending = dialog?.pending || dialog;
  const title = pending?.title || "Are you sure?";
  const description =
    pending?.description || "Please confirm if you want to proceed with this action.";
  const actionText = pending?.actionText || "Confirm";
  const cancelText = pending?.cancelText || "Cancel";

  const handleConfirm = async () => {
    setLoading(true);
    try {
      await onConfirm?.({
        status: true,
        setConfirmLoading: setLoading,
        setSuccess: () => {},
      });
    } finally {
      setLoading(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px]"
        onClick={loading ? undefined : onCancel}
      />
      <div className="relative z-[111] w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-rose-50 text-rose-600">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <h3 className="text-center text-base font-semibold text-slate-900">
          {title}
        </h3>
        <p className="mt-1.5 text-center text-xs leading-relaxed text-slate-500">
          {description}
        </p>
        <div className="mt-5 flex items-center gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50 cursor-pointer"
          >
            {cancelText}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={handleConfirm}
            className="flex-1 rounded-xl bg-rose-600 px-4 py-2 text-xs font-medium text-white hover:bg-rose-700 transition-colors disabled:opacity-50 cursor-pointer"
          >
            {loading ? "Processing..." : actionText}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
