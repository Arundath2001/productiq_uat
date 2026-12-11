import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Joins truthy class names into a single space-separated string.
 */
export function cn(...inputs) {
  const classes = [];
  for (const item of inputs) {
    if (!item) continue;
    if (typeof item === "string") {
      classes.push(item);
    } else if (Array.isArray(item)) {
      const nested = cn(...item);
      if (nested) classes.push(nested);
    } else if (typeof item === "object") {
      for (const [key, val] of Object.entries(item)) {
        if (val) classes.push(key);
      }
    }
  }
  return classes.join(" ");
}

export function ensureString(val) {
  if (val === null || val === undefined) return "";
  return String(val);
}

export function isArray(val) {
  return Array.isArray(val) ? val : [];
}

/**
 * Runs an effect only on updates (skips the initial mount).
 */
export function useDidUpdate(fn, deps) {
  const mountedRef = useRef(false);

  useEffect(() => {
    if (mountedRef.current) {
      return fn();
    }
    mountedRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/**
 * Locks body scrolling while `locked` is true.
 */
export function useLockScrollbar(locked) {
  useEffect(() => {
    if (!locked) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [locked]);
}

/**
 * Copies text to clipboard with timed copied state.
 */
export function useClipboard({ timeout = 2000 } = {}) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef(null);

  const copy = useCallback(
    async (text) => {
      try {
        if (navigator?.clipboard?.writeText) {
          await navigator.clipboard.writeText(String(text ?? ""));
        } else {
          const el = document.createElement("textarea");
          el.value = String(text ?? "");
          el.style.position = "fixed";
          el.style.opacity = "0";
          document.body.appendChild(el);
          el.select();
          document.execCommand("copy");
          document.body.removeChild(el);
        }
        setCopied(true);
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => setCopied(false), timeout);
      } catch {
        setCopied(false);
      }
    },
    [timeout]
  );

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return { copied, copy };
}

/**
 * Calls `handler` when clicking outside `ref` or pressing Escape.
 */
export function useClickOutside(ref, handler, active = true) {
  useEffect(() => {
    if (!active) return;

    const onPointerDown = (event) => {
      if (!ref.current || ref.current.contains(event.target)) return;
      handler(event);
    };

    const onKeyDown = (event) => {
      if (event.key === "Escape") handler(event);
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [ref, handler, active]);
}

/**
 * Tracks mobile/sm breakpoint (< 640px).
 */
export function useIsMobile(breakpoint = 640) {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth < breakpoint : false
  );

  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${breakpoint - 1}px)`);
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, [breakpoint]);

  return isMobile;
}

/**
 * Recursively cleans empty/null/undefined keys from filter objects.
 */
export function deepCleanNulls(obj) {
  if (Array.isArray(obj)) {
    const cleaned = obj
      .map((item) => (typeof item === "object" && item !== null ? deepCleanNulls(item) : item))
      .filter((item) => item !== null && item !== undefined && item !== "");
    return cleaned;
  }

  if (typeof obj === "object" && obj !== null) {
    const out = {};
    for (const [key, value] of Object.entries(obj)) {
      if (!key) continue;
      if (value === null || value === undefined || value === "") continue;
      if (typeof value === "object") {
        const cleaned = deepCleanNulls(value);
        if (Array.isArray(cleaned) && cleaned.length === 0) continue;
        if (!Array.isArray(cleaned) && Object.keys(cleaned).length === 0) continue;
        out[key] = cleaned;
      } else {
        out[key] = value;
      }
    }
    return out;
  }

  return obj;
}

export function existedValue(obj) {
  if (typeof obj !== "object" || obj === null) return {};
  const result = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val === undefined || val === null || val === "") continue;
    if (Array.isArray(val) && val.length === 0) continue;
    if (typeof val === "object" && !Array.isArray(val) && Object.keys(val).length === 0) continue;
    result[key] = val;
  }
  return result;
}

/**
 * Formats numbers or currency values using Intl.NumberFormat.
 */
export function formatCurrencyValue(input, currency = null) {
  const formatNumber = (num) => {
    const options = currency
      ? {
          style: "currency",
          currency,
          minimumFractionDigits: 0,
          maximumFractionDigits: 2,
        }
      : {};
    try {
      return num.toLocaleString("en-IN", options);
    } catch {
      return currency ? `${currency} ${num.toLocaleString("en-IN")}` : num.toLocaleString("en-IN");
    }
  };

  if (typeof input === "number" && !Number.isNaN(input)) {
    return formatNumber(input);
  }

  if (currency && typeof input === "string" && input.trim() !== "" && !Number.isNaN(Number(input))) {
    return formatNumber(Number(input));
  }

  return input;
}

/**
 * Parses common date/time strings without moment/dayjs dependencies.
 */
export function parseDateInput(input) {
  if (!input) return null;
  if (input instanceof Date) {
    return Number.isNaN(input.getTime()) ? null : input;
  }
  const str = String(input).trim();
  if (!str) return null;

  // YYYY/MM/DD or YYYY-MM-DD
  const ymd = str.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})(?:$|T|\s)/);
  if (ymd) {
    const [, y, m, d] = ymd;
    const parsed = new Date(str);
    if (!Number.isNaN(parsed.getTime()) && str.includes("T")) return parsed;
    const localDate = new Date(Number(y), Number(m) - 1, Number(d));
    return Number.isNaN(localDate.getTime()) ? null : localDate;
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmy = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    const [, d, m, y] = dmy;
    const localDate = new Date(Number(y), Number(m) - 1, Number(d));
    return Number.isNaN(localDate.getTime()) ? null : localDate;
  }

  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatDateDDMMYYYY(input) {
  const date = parseDateInput(input);
  if (!date) return "----";
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function formatDateMedium(input) {
  const date = parseDateInput(input);
  if (!date) return "----";
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatDateISO(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return "";
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function formatTime12h(input) {
  if (!input) return null;
  const str = String(input).trim();
  const match = str.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return null;
  const hours = Number(match[1]);
  const mins = Number(match[2]);
  if (hours > 23 || mins > 59) return null;
  const suffix = hours >= 12 ? "PM" : "AM";
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${String(h12).padStart(2, "0")}:${String(mins).padStart(2, "0")} ${suffix}`;
}

export function isTimeOnlyString(input) {
  if (typeof input !== "string") return false;
  return /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.test(input.trim());
}

export function toQueryString(obj) {
  if (!obj || typeof obj !== "object") return "";
  const params = new URLSearchParams();
  for (const [key, val] of Object.entries(obj)) {
    if (val !== undefined && val !== null && val !== "") {
      params.set(key, String(val));
    }
  }
  return params.toString();
}

export function fuzzyMatch(text, query) {
  if (!query) return true;
  const target = String(text ?? "").toLowerCase();
  const q = String(query).toLowerCase().trim();
  if (!q) return true;
  if (target.includes(q)) return true;

  // Subsequence fallback for short fuzzy queries
  let qi = 0;
  for (let i = 0; i < target.length && qi < q.length; i++) {
    if (target[i] === q[qi]) qi++;
  }
  return qi === q.length;
}
