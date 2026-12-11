/* eslint-disable react/prop-types */
import { Fragment, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Calendar,
  Check,
  ChevronDown,
  Clock,
  Copy,
  Info,
  MoreHorizontal,
  Trash2,
} from "lucide-react";
import {
  Avatar,
  Badge,
  CircleProgress,
  ConfirmDialog,
  Drawer,
  Highlight,
} from "./ui";
import {
  cn,
  ensureString,
  formatCurrencyValue,
  formatDateDDMMYYYY,
  formatDateMedium,
  formatTime12h,
  isArray,
  isTimeOnlyString,
  useClickOutside,
  useClipboard,
} from "./utils";

export const InputColumns = ({ row, col, ...props }) => {
  const data = row.getValue(col?.field) || {};

  const handleChange = (val) => {
    row.original.inputValue = val;
    if (typeof data?.onChange === "function") {
      data.onChange({ value: val, row: row.original });
    }
  };

  if (data.disabled) {
    return <DefaultColumns {...props} row={row} col={col} />;
  }

  return (
    <input
      type={data.type || "text"}
      defaultValue={data.defaultValue ?? data.value ?? ""}
      placeholder={data.placeholder || "Enter value..."}
      onChange={(e) => handleChange(e.target.value)}
      className={cn(
        "h-8 w-full min-w-[110px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 outline-none transition-all focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20",
        data.className
      )}
    />
  );
};

export const Actions = ({ row, table, col }) => {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [activeDrawerAction, setActiveDrawerAction] = useState(null);
  const [pendingDialogAction, setPendingDialogAction] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useClickOutside(menuRef, () => setMenuOpen(false), menuOpen);

  const dropdown = col.dropdown;
  const actions = col?.actions || [];
  let lineList = [];
  let dropdownList = [];

  const data = row.original;
  const _id = data?._id ?? data?.id ?? row.id ?? "";

  const visible = (action) => {
    if (action?.hide) return false;
    if (typeof action?.hidden !== "function") return true;
    try {
      return !action.hidden({ doc: data, id: _id, row });
    } catch {
      return true;
    }
  };

  if (col.field) {
    const extraActions = row.getValue(col.field);
    if (Array.isArray(extraActions) && extraActions.length > 0) {
      if (col?.isFieldDropdown) dropdownList = [...extraActions];
      else lineList = [...extraActions];
    }
  }

  if (!dropdown) lineList = [...lineList, ...actions].filter(visible);
  else dropdownList = [...dropdownList, ...actions].filter(visible);

  const handleClick = async (action) => {
    table.options.meta?.setTableSettings?.((prev) => ({
      ...prev,
      enableFullScreen: false,
    }));

    if (action.dialog) {
      setPendingDialogAction(action);
      return;
    }

    if (typeof action.onClick === "function") {
      action.onClick({ id: _id, doc: data });
    } else if (action.onClick !== undefined) {
      console.error(
        "Expected a function for 'onClick' in TwdTable action, received:",
        action.onClick
      );
    }
  };

  const onClickActions = (action) => {
    setMenuOpen(false);
    if (action?.drawer) {
      if (action?.subRow) {
        const isOpen = !row.getIsExpanded();
        row.toggleExpanded(isOpen);
        table.getState()?.setExpandedRowActions?.((prev) => ({
          ...prev,
          [row.id]: {
            children: action.children,
            isOpen,
          },
        }));
      } else {
        setActiveDrawerAction(action);
        setIsDrawerOpen(true);
      }
    }
    handleClick(action);
  };

  return (
    <div
      className={cn(
        "flex w-full items-center justify-center gap-1.5",
        dropdownList.length > 0 && "flex-row-reverse"
      )}
    >
      {dropdownList.length > 0 && (
        <div ref={menuRef} className="relative inline-block text-left">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label="Row actions"
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-2xs transition-colors hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 z-50 mt-1.5 w-48 origin-top-right rounded-xl border border-slate-200 bg-white p-1 shadow-xl ring-1 ring-slate-900/5">
              {dropdownList.map((action, idx) => {
                const isDelete =
                  String(action?.label ?? "").toLowerCase() === "delete";
                return (
                  <Fragment key={idx}>
                    {isDelete && idx > 0 && (
                      <div className="my-1 h-px bg-slate-100" />
                    )}
                    <button
                      type="button"
                      {...(action?.tooltip &&
                        action?.tooltipContent && {
                          "data-tooltip": true,
                          "data-tooltip-content": action.tooltipContent,
                        })}
                      onClick={() => onClickActions(action)}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors cursor-pointer",
                        isDelete
                          ? "text-rose-600 hover:bg-rose-50"
                          : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                      )}
                    >
                      <span className="flex h-4 w-4 shrink-0 items-center justify-center">
                        {action?.icon ||
                          (isDelete ? (
                            <Trash2 className="h-3.5 w-3.5" />
                          ) : (
                            <Info className="h-3.5 w-3.5" />
                          ))}
                      </span>
                      <span className="truncate">
                        {action?.label ?? (isDelete ? "Delete" : "Action")}
                      </span>
                    </button>
                  </Fragment>
                );
              })}
            </div>
          )}
        </div>
      )}

      {lineList.length > 0 && (
        <div className="flex items-center justify-center gap-1">
          {lineList.map((action, idx) => (
            <button
              key={idx}
              type="button"
              {...(action?.tooltip &&
                action?.tooltipContent && {
                  "data-tooltip": true,
                  "data-tooltip-content": action.tooltipContent,
                })}
              onClick={() => onClickActions(action)}
              className={cn(
                "flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-600 transition-all hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 cursor-pointer",
                action?.className,
                row.getIsExpanded() && action?.drawer && action?.subRow
                  ? "rotate-180 border-blue-200 bg-blue-50 text-blue-600"
                  : ""
              )}
            >
              {action?.icon || <Info className="h-3.5 w-3.5" />}
            </button>
          ))}
        </div>
      )}

      {activeDrawerAction &&
        typeof activeDrawerAction.children === "function" && (
          <Drawer
            position={activeDrawerAction.position || "right"}
            show={isDrawerOpen}
            onClose={() => setIsDrawerOpen(false)}
          >
            {activeDrawerAction.children({
              isOpen: isDrawerOpen,
              close: () => setIsDrawerOpen(false),
              doc: data,
            })}
          </Drawer>
        )}

      {pendingDialogAction && (
        <ConfirmDialog
          dialog={pendingDialogAction.dialog}
          onCancel={() => setPendingDialogAction(null)}
          onConfirm={async (result) => {
            if (typeof pendingDialogAction.onClick === "function") {
              await pendingDialogAction.onClick({
                id: _id,
                doc: data,
                action: result,
              });
            }
            setPendingDialogAction(null);
          }}
        />
      )}
    </div>
  );
};

export const DropDown = ({ row, column, table, col }) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const data = row.getValue(col?.field);

  useClickOutside(containerRef, () => setOpen(false), open);

  if (data === undefined) return null;

  let value = {};
  let options = col?.options || null;

  if (typeof data === "object" && data !== null) {
    if (data.options) options = data.options;
    const rawVal =
      typeof data?.value === "object" && data?.value
        ? data.value.value
        : data?.value;
    value =
      options?.find(
        (item) =>
          String(item.value).toLowerCase() === String(rawVal).toLowerCase()
      ) ||
      data?.value ||
      {};
  } else {
    value =
      options?.find(
        (item) => String(item.value).toLowerCase() === String(data).toLowerCase()
      ) || { label: String(data ?? ""), value: data };
  }

  const activeColor = data?.value?.color || value?.color || "info";
  const activeLabel =
    data?.value?.label ||
    value?.label ||
    (typeof value === "string" ? value : "");
  const ActiveIcon = data?.value?.icon || value?.icon || null;
  const isDisabled = Boolean(data?.disabled || col?.disabled);

  const handleChangeStatus = (nextVal) => {
    setOpen(false);
    table.options.meta?.updateData?.({
      type: "dropdown",
      value: nextVal,
      row,
      column,
    });
  };

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        disabled={isDisabled}
        onClick={(e) => {
          e.stopPropagation();
          if (!options || options.length === 0) {
            handleChangeStatus(
              data?.value?.value ?? data?.value ?? value?.value
            );
          } else {
            setOpen((prev) => !prev);
          }
        }}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full transition-all",
          isDisabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"
        )}
      >
        <Badge
          color={activeColor}
          variant="soft"
          dot={!ActiveIcon}
          className="pr-2"
        >
          {ActiveIcon ? <ActiveIcon className="h-3.5 w-3.5" /> : null}
          <span>{activeLabel || "Select"}</span>
          {options?.length > 0 && !isDisabled && (
            <ChevronDown className="h-3 w-3 opacity-70" />
          )}
        </Badge>
      </button>

      {open && options?.length > 0 && (
        <div className="absolute left-0 z-50 mt-1.5 max-h-56 w-44 overflow-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl ring-1 ring-slate-900/5">
          {options.map((item, idx) => {
            const isSelected =
              String(item.value).toLowerCase() ===
              String(value?.value ?? data?.value?.value ?? "").toLowerCase();
            const ItemIcon = item.icon;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleChangeStatus(item.value)}
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs capitalize transition-colors cursor-pointer",
                  isSelected
                    ? "bg-blue-50 font-medium text-blue-700"
                    : "text-slate-700 hover:bg-slate-100"
                )}
              >
                <span className="flex min-w-0 items-center gap-2">
                  {ItemIcon && <ItemIcon className="h-3.5 w-3.5 shrink-0" />}
                  <span className="truncate">{item.label}</span>
                </span>
                {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const Amount = ({ row, col }) => {
  const data = row.getValue(col?.field);
  if (data === null || data === undefined || data === "") return null;

  let amount = 0;
  let profit = null;
  let currency = col?.currency ?? "INR";

  if (typeof data === "number" || typeof data === "string") {
    amount = formatCurrencyValue(data, currency);
  } else if (typeof data === "object") {
    if (data?.currency) currency = data.currency;
    amount = formatCurrencyValue(data?.amount ?? 0, currency);
    profit = data?.profit;
  }

  return (
    <div className="flex items-center justify-end gap-2 tabular-nums">
      <span className="font-semibold text-slate-800">{amount}</span>
      {profit !== null && profit !== undefined && profit !== "" && (
        <Badge color="success" variant="soft" className="rounded-md px-1.5 py-0.5 text-[11px]">
          +{profit}%
        </Badge>
      )}
    </div>
  );
};

export const DateAndTime = ({ row, col }) => {
  const data = row.getValue(col?.field);
  if (!data) return null;

  let first = null;
  let second = null;

  if (typeof data === "string") {
    if (isTimeOnlyString(data)) {
      first = formatTime12h(data);
    } else {
      first = formatDateDDMMYYYY(data);
    }
  } else if (typeof data === "object") {
    first = formatDateDDMMYYYY(data?.date);
    second = formatTime12h(data?.time);
  }

  if (col.order === -1) {
    const temp = second;
    second = first;
    first = temp;
  }

  return (
    <div className="leading-tight">
      <p className="text-xs font-medium text-slate-700 tabular-nums">
        {first || "----"}
      </p>
      {second && (
        <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
          {second}
        </p>
      )}
    </div>
  );
};

export const Profile = ({ row, col, column, table }) => {
  const data = row.getValue(col.field);
  const globalQuery = ensureString(table.getState()?.globalFilter);
  const columnQuery = ensureString(column?.getFilterValue?.());

  const name = typeof data === "string" ? data : data?.name ?? "";
  const img = typeof data === "object" ? data?.img ?? "" : "";

  return (
    <div className="flex items-center gap-3">
      <Avatar size={8} name={name} src={img} />
      <span className="font-medium text-slate-800 truncate">
        <Highlight query={[globalQuery, columnQuery]}>{name}</Highlight>
      </span>
    </div>
  );
};

export const Id = ({ row, col, table, highlight, isUrl = false }) => {
  const raw = row.getValue(col.field);
  const value = String(raw ?? "");
  const { copied, copy } = useClipboard({ timeout: 2000 });
  const query = ensureString(table.getState()?.globalFilter);

  const content = highlight ? <Highlight query={query}>{value}</Highlight> : value;

  return (
    <div
      className={cn(
        "group/id inline-flex items-center gap-1.5",
        isUrl || col?.isUrl ? "justify-start" : "justify-center"
      )}
    >
      {isUrl || col?.isUrl ? (
        <Link
          to={value}
          target="_blank"
          className="font-mono text-xs font-semibold text-blue-600 underline underline-offset-2 hover:text-blue-700"
        >
          {content}
        </Link>
      ) : (
        <span className="rounded-md bg-slate-100/90 px-2 py-0.5 font-mono text-xs font-semibold text-blue-700 ring-1 ring-slate-200/70">
          {content}
        </span>
      )}

      {col?.copy && value && (
        <button
          type="button"
          data-tooltip
          data-tooltip-content={copied ? "Copied!" : "Copy"}
          onClick={(e) => {
            e.stopPropagation();
            copy(value);
          }}
          className={cn(
            "flex h-6 w-6 items-center justify-center rounded-md text-slate-400 transition-all hover:bg-slate-100 hover:text-slate-700 cursor-pointer",
            copied
              ? "opacity-100 text-emerald-600"
              : "opacity-0 group-hover/td:opacity-100 group-hover/id:opacity-100"
          )}
          aria-label="Copy ID"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
        </button>
      )}
    </div>
  );
};

export const Address = ({ table, column, row, col }) => {
  const globalQuery = ensureString(table.getState()?.globalFilter);
  const columnQuery = ensureString(column?.getFilterValue?.());
  const { copied, copy } = useClipboard({ timeout: 2000 });
  const value = String(row.getValue(col?.field) ?? "");

  return (
    <div className="group/addr flex items-center gap-1.5 max-w-[220px] xl:max-w-[260px]">
      <p className="truncate text-xs text-slate-600" title={value}>
        <Highlight query={[globalQuery, columnQuery]}>{value}</Highlight>
      </p>
      {col?.copy && value && (
        <button
          type="button"
          data-tooltip
          data-tooltip-content={copied ? "Copied!" : "Copy"}
          onClick={(e) => {
            e.stopPropagation();
            copy(value);
          }}
          className={cn(
            "flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-slate-400 transition-all hover:bg-slate-100 hover:text-slate-700 cursor-pointer",
            copied
              ? "opacity-100 text-emerald-600"
              : "opacity-0 group-hover/td:opacity-100 group-hover/addr:opacity-100"
          )}
          aria-label="Copy address"
        >
          {copied ? (
            <Check className="h-3 w-3" />
          ) : (
            <Copy className="h-3 w-3" />
          )}
        </button>
      )}
    </div>
  );
};

export const BadgeCell = ({ row, col }) => {
  const data = row.getValue(col?.field);
  const _isArray = col?.isArray ?? false;

  if (data === null || data === undefined) return null;

  if (_isArray) {
    return (
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {isArray(data).map((d, idx) => (
          <Badge key={idx} color="neutral" variant="soft" className="rounded-md">
            {typeof d === "object" ? d?.label ?? "" : d}
          </Badge>
        ))}
      </div>
    );
  }

  let color = "neutral";
  let value = "";
  let ItemIcon = null;

  if (typeof data === "object" && data !== null) {
    if (
      data.color &&
      [
        "success",
        "info",
        "error",
        "neutral",
        "warning",
        "secondary",
        "primary",
      ].includes(data.color)
    ) {
      color = data.color;
    }
    value = data.label ?? "";
    ItemIcon = data.icon || null;
  } else {
    value = String(data);
  }

  return (
    <div className="flex items-center justify-center">
      <Badge
        title={data?.tooltip ? data?.tooltipContent : undefined}
        color={color}
        variant={data?.variant ?? col?.variant ?? "soft"}
        dot={!ItemIcon}
        className="whitespace-nowrap"
      >
        {ItemIcon && <ItemIcon className="h-3.5 w-3.5" />}
        <span>{value}</span>
      </Badge>
    </div>
  );
};

export const BundleCell = ({ row, col }) => {
  const data = row.getValue(col?.field);
  if (!data || typeof data !== "object") return null;

  const date = data.date ? formatDateMedium(data.date) : null;
  const time = data.time || null;

  return (
    <div className="flex max-w-xs items-center gap-3 2xl:max-w-sm">
      <Avatar size={9} name={data?.title ?? ""} src={data?.img ?? ""} />
      <div className="min-w-0">
        <p className="truncate">
          <a
            href={data?.link || "#"}
            className="text-xs font-semibold text-slate-800 transition-colors hover:text-blue-600"
          >
            {data?.title ?? ""}
          </a>
        </p>
        <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-500">
          {(date || time) && (
            <>
              <span className="inline-flex shrink-0 items-center gap-1">
                {date && date !== "----" ? (
                  <>
                    <Calendar className="h-3 w-3 text-slate-400" />
                    <span>{date}</span>
                  </>
                ) : (
                  <>
                    <Clock className="h-3 w-3 text-slate-400" />
                    <span>{time}</span>
                  </>
                )}
              </span>
              <span className="h-3 w-px bg-slate-200" />
            </>
          )}
          <span>
            <strong className="font-semibold text-slate-700">
              {data?.count?.value ?? 0}
            </strong>{" "}
            {data?.count?.label ?? ""}
          </span>
        </div>
      </div>
    </div>
  );
};

export const CollaboratorCell = ({ row, col }) => {
  const data = row.getValue(col?.field);
  if (!Array.isArray(data)) return null;

  const visibleCount = col?.visibleCount || 5;
  const collaborators = data.slice(0, visibleCount);
  const extraCount = data.length - visibleCount;

  if (extraCount > 0) {
    collaborators.push({
      img: null,
      tooltip: `+${extraCount} more`,
      name: `+${extraCount}`,
    });
  }

  return (
    <div className="flex -space-x-2">
      {collaborators.map((item, idx) => (
        <Avatar
          key={idx}
          title={item?.tooltip ?? item?.name ?? "Unknown"}
          size={7}
          name={item?.name ?? "Unknown"}
          src={item?.img ?? ""}
          className="rounded-full transition-transform hover:z-10 hover:scale-110"
        />
      ))}
    </div>
  );
};

export const ProgressColumns = ({ row, col }) => {
  const value = Number(row.getValue(col?.field));
  if (Number.isNaN(value) || value < 0 || value > 100) return null;

  const getColor = (val) => {
    if (val === 0) return "neutral";
    if (val === 100) return "success";
    if (val < 10) return "warning";
    if (val < 50) return "info";
    return "primary";
  };

  return (
    <CircleProgress size={44} strokeWidth={4} value={value} color={getColor(value)}>
      <span className="text-[10px] font-bold text-slate-700 tabular-nums">
        {value}%
      </span>
    </CircleProgress>
  );
};

export const DefaultColumns = ({ row, table, col, highlight, classNames }) => {
  const query = ensureString(table.getState()?.globalFilter);
  const { copied, copy } = useClipboard({ timeout: 2000 });

  let value = row.getValue(col?.field);
  if (value && typeof value === "object" && value?.defaultValue !== undefined) {
    value = value.defaultValue;
  }

  if (typeof value === "object" && value !== null && !value.$$typeof) {
    if (value.label !== undefined) value = value.label;
    else if (value.name !== undefined) value = value.name;
    else value = JSON.stringify(value);
  }

  value = formatCurrencyValue(value);
  if (value === "" || value === null || value === undefined) {
    value = "-";
  }

  return (
    <div className="inline-flex items-center gap-1.5">
      <span className={cn("text-xs text-slate-700", classNames?.span)}>
        {highlight ? <Highlight query={query}>{value}</Highlight> : value}
      </span>

      {col?.copy && value && value !== "-" && (
        <button
          type="button"
          data-tooltip
          data-tooltip-content={copied ? "Copied!" : "Copy"}
          onClick={(e) => {
            e.stopPropagation();
            copy(value);
          }}
          className={cn(
            "flex h-5 w-5 items-center justify-center rounded-md text-slate-400 transition-all hover:bg-slate-100 hover:text-slate-700 cursor-pointer",
            copied ? "opacity-100 text-emerald-600" : "opacity-0 group-hover/td:opacity-100"
          )}
          aria-label="Copy Value"
        >
          {copied ? (
            <Check className="h-3 w-3" />
          ) : (
            <Copy className="h-3 w-3" />
          )}
        </button>
      )}
    </div>
  );
};
