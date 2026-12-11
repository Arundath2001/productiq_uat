import { useCallback, useMemo, useState } from "react";
import { fuzzyMatch } from "./utils";

/**
 * Lightweight TanStack-compatible table state engine.
 * Supports sorting (client & manual), global filtering, column visibility,
 * column pinning, row selection, row expansion, and pagination metadata.
 */
export function useTableEngine({
  data = [],
  columns = [],
  state = {},
  meta = {},
  enableSorting = true,
  onGlobalFilterChange,
  onColumnVisibilityChange,
  onColumnPinningChange,
  onExpandedChange,
  onSortingChange,
  manualSorting = false,
  pageCount = 1,
  enableRowSelection = () => true,
}) {
  const [rowSelection, setRowSelection] = useState({});
  const [paginationState, setPaginationState] = useState({
    pageIndex: 0,
    pageSize: meta?.defaultLimit || 50,
  });

  const globalFilter = state.globalFilter ?? "";
  const sorting = useMemo(() => state.sorting ?? [], [state.sorting]);
  const columnVisibility = useMemo(
    () => state.columnVisibility ?? {},
    [state.columnVisibility]
  );
  const columnPinning = useMemo(
    () => state.columnPinning ?? {},
    [state.columnPinning]
  );
  const expanded = useMemo(() => state.expanded ?? {}, [state.expanded]);

  const setColumnPinning = useCallback(
    (updater) => {
      if (typeof onColumnPinningChange === "function") {
        onColumnPinningChange(updater);
      }
    },
    [onColumnPinningChange]
  );

  const setColumnVisibility = useCallback(
    (updater) => {
      if (typeof onColumnVisibilityChange === "function") {
        onColumnVisibilityChange(updater);
      }
    },
    [onColumnVisibilityChange]
  );

  const setExpanded = useCallback(
    (updater) => {
      if (typeof onExpandedChange === "function") {
        onExpandedChange(updater);
      }
    },
    [onExpandedChange]
  );

  const setSorting = useCallback(
    (updater) => {
      if (typeof onSortingChange === "function") {
        onSortingChange(updater);
      }
    },
    [onSortingChange]
  );

  // Build normalized column objects
  const normalizedColumns = useMemo(() => {
    return (columns || []).map((colDef, index) => {
      const id = colDef.id || colDef.accessorKey || `col_${index}`;
      const accessorKey = colDef.accessorKey;
      const accessorFn = accessorKey
        ? (row) => row?.[accessorKey]
        : colDef.accessorFn || null;

      const isVisible = () => columnVisibility[id] !== false;

      const getIsPinned = () => {
        if (columnPinning.left?.includes(id)) return "left";
        if (columnPinning.right?.includes(id)) return "right";
        return false;
      };

      const pin = (side) => {
        setColumnPinning((prev) => {
          const left = (prev?.left || []).filter((c) => c !== id);
          const right = (prev?.right || []).filter((c) => c !== id);
          if (side === "left") left.push(id);
          if (side === "right") right.push(id);
          return { left, right };
        });
      };

      const getCanSort = () =>
        Boolean(enableSorting && colDef.enableSorting && accessorKey);

      const getIsSorted = () => {
        const found = sorting.find((s) => s.id === id);
        if (!found) return false;
        return found.desc ? "desc" : "asc";
      };

      const getToggleSortingHandler = () => () => {
        if (!getCanSort()) return;
        setSorting((prev) => {
          const existing = prev.find((s) => s.id === id);
          if (!existing) return [{ id, desc: false }];
          if (!existing.desc) return [{ id, desc: true }];
          return [];
        });
      };

      return {
        id,
        columnDef: colDef,
        accessorFn,
        getCanHide: () => Boolean(colDef.enableHiding),
        getIsVisible: isVisible,
        toggleVisibility: (val) => {
          setColumnVisibility((prev) => ({
            ...prev,
            [id]: typeof val === "boolean" ? val : prev[id] === false,
          }));
        },
        getCanPin: () => Boolean(accessorFn && !["serialNumber", "select"].includes(id)),
        getIsPinned,
        pin,
        getCanSort,
        getIsSorted,
        getToggleSortingHandler,
        getFilterValue: () => "",
      };
    });
  }, [
    columns,
    columnVisibility,
    columnPinning,
    enableSorting,
    sorting,
    setColumnPinning,
    setColumnVisibility,
    setSorting,
  ]);

  const visibleColumns = useMemo(() => {
    const visible = normalizedColumns.filter((c) => c.getIsVisible());
    const leftPinned = visible.filter((c) => c.getIsPinned() === "left");
    const unpinned = visible.filter((c) => !c.getIsPinned());
    const rightPinned = visible.filter((c) => c.getIsPinned() === "right");
    return [...leftPinned, ...unpinned, ...rightPinned];
  }, [normalizedColumns]);

  // Apply client-side global filter if globalFilter is set
  const filteredData = useMemo(() => {
    if (!globalFilter) return data;
    return data.filter((row) =>
      Object.values(row || {}).some((val) => {
        if (val === null || val === undefined) return false;
        if (typeof val === "object") return fuzzyMatch(JSON.stringify(val), globalFilter);
        return fuzzyMatch(val, globalFilter);
      })
    );
  }, [data, globalFilter]);

  // Apply client-side sorting when manualSorting is false
  const sortedData = useMemo(() => {
    if (manualSorting || sorting.length === 0) return filteredData;
    const activeSort = sorting[0];
    const col = normalizedColumns.find((c) => c.id === activeSort.id);
    if (!col?.accessorFn) return filteredData;

    return [...filteredData].sort((a, b) => {
      const va = col.accessorFn(a);
      const vb = col.accessorFn(b);
      const extract = (v) => {
        if (v === null || v === undefined) return "";
        if (typeof v === "object") return v.label ?? v.name ?? v.amount ?? v.date ?? "";
        return v;
      };
      const sa = extract(va);
      const sb = extract(vb);
      if (typeof sa === "number" && typeof sb === "number") {
        return activeSort.desc ? sb - sa : sa - sb;
      }
      const cmp = String(sa).localeCompare(String(sb), undefined, { numeric: true });
      return activeSort.desc ? -cmp : cmp;
    });
  }, [filteredData, manualSorting, sorting, normalizedColumns]);

  const buildRow = useCallback(
    (original, index, tableRef) => {
      const rowId = String(original?._id ?? original?.id ?? index);

      const getValue = (field) => {
        if (!field) return undefined;
        return original?.[field];
      };

      const rowObj = {
        id: rowId,
        index,
        original,
        getValue,
        getCanSelect: () => {
          if (typeof enableRowSelection === "function") {
            return Boolean(enableRowSelection({ original, id: rowId, index }));
          }
          return Boolean(enableRowSelection);
        },
        getIsSelected: () => Boolean(rowSelection[rowId]),
        getIsSomeSelected: () => false,
        getToggleSelectedHandler: () => (e) => {
          const checked = e?.target ? e.target.checked : !rowSelection[rowId];
          setRowSelection((prev) => {
            const next = { ...prev };
            if (checked) next[rowId] = true;
            else delete next[rowId];
            return next;
          });
        },
        getIsExpanded: () => Boolean(expanded[rowId]),
        toggleExpanded: (val) => {
          setExpanded((prev) => {
            const nextVal = typeof val === "boolean" ? val : !prev[rowId];
            return { ...prev, [rowId]: nextVal };
          });
        },
      };

      const buildCell = (col) => {
        const value = col.accessorFn ? col.accessorFn(original) : undefined;
        return {
          id: `${rowId}_${col.id}`,
          column: col,
          row: rowObj,
          getValue: () => value,
          getContext: () => ({
            row: rowObj,
            column: col,
            table: tableRef,
            getValue: () => value,
          }),
        };
      };

      rowObj.getAllCells = () => normalizedColumns.map(buildCell);
      rowObj.getVisibleCells = () => visibleColumns.map(buildCell);

      return rowObj;
    },
    [rowSelection, expanded, enableRowSelection, normalizedColumns, visibleColumns, setExpanded]
  );

  const tableApi = useMemo(() => {
    const api = {
      options: { meta },
      filters: state.filters,
      setFilters: meta?.setFilters,
      getState: () => ({
        ...state,
        rowSelection,
        pagination: paginationState,
      }),
      setGlobalFilter: (val) => onGlobalFilterChange?.(val),
      getAllColumns: () => normalizedColumns,
      getVisibleLeafColumns: () => visibleColumns,
      resetColumnVisibility: () => setColumnVisibility({}),
      setColumnVisibility,
      getHeaderGroups: () => [
        {
          id: "header_group_0",
          headers: visibleColumns.map((col) => ({
            id: col.id,
            column: col,
            isPlaceholder: false,
            getContext: () => ({
              column: col,
              table: api,
            }),
          })),
        },
      ],
      getCoreRowModel: () => ({
        rows: sortedData.map((item, idx) => buildRow(item, idx, api)),
      }),
      getRowModel: () => ({
        rows: sortedData.map((item, idx) => buildRow(item, idx, api)),
      }),
      getSelectedRowModel: () => {
        const allRows = sortedData.map((item, idx) => buildRow(item, idx, api));
        return {
          rows: allRows.filter((r) => r.getIsSelected()),
        };
      },
      getIsAllRowsSelected: () => {
        const selectableRows = sortedData
          .map((item, idx) => buildRow(item, idx, api))
          .filter((r) => r.getCanSelect());
        return (
          selectableRows.length > 0 &&
          selectableRows.every((r) => r.getIsSelected())
        );
      },
      getIsSomeRowsSelected: () => {
        const selectableRows = sortedData
          .map((item, idx) => buildRow(item, idx, api))
          .filter((r) => r.getCanSelect());
        const selectedCount = selectableRows.filter((r) => r.getIsSelected()).length;
        return selectedCount > 0 && selectedCount < selectableRows.length;
      },
      getToggleAllRowsSelectedHandler: () => (e) => {
        const checked = e?.target
          ? e.target.checked
          : !api.getIsAllRowsSelected();
        if (!checked) {
          setRowSelection({});
          return;
        }
        const next = {};
        sortedData.forEach((item, idx) => {
          const row = buildRow(item, idx, api);
          if (row.getCanSelect()) next[row.id] = true;
        });
        setRowSelection(next);
      },
      resetRowSelection: () => setRowSelection({}),
      setPageIndex: (pageIndex) =>
        setPaginationState((prev) => ({ ...prev, pageIndex })),
      setPageSize: (pageSize) =>
        setPaginationState((prev) => ({ ...prev, pageSize, pageIndex: 0 })),
      getPageCount: () => Math.max(1, pageCount),
    };
    return api;
  }, [
    meta,
    state,
    rowSelection,
    paginationState,
    onGlobalFilterChange,
    normalizedColumns,
    visibleColumns,
    setColumnVisibility,
    sortedData,
    buildRow,
    pageCount,
  ]);

  return tableApi;
}

/**
 * Renders either a function component with context or a static JSX/string value.
 */
export function flexRender(Comp, props) {
  if (typeof Comp === "function") {
    return Comp(props);
  }
  return Comp ?? null;
}
