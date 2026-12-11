/* eslint-disable react-hooks/exhaustive-deps, react/prop-types */
import {
  cloneElement,
  isValidElement,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Search } from "lucide-react";
import { Toolbar } from "./Toolbar";
import { PaginationSection } from "./PaginationSection";
import GenerateColumns from "./Columns";
import ListView from "./ListView";
import GridView from "./GridView";
import { SelectedRowsActions } from "./SelectedRowsActions";
import { flexRender, useTableEngine } from "./useTableEngine";
import { cn, toQueryString, useDidUpdate, useLockScrollbar } from "./utils";

/**
 * TwdTable Component
 *
 * Full-featured data table with faceted filters, tab filtering, column visibility
 * & pinning, sorting, selection + bulk actions, expandable sub-rows/drawers,
 * list/grid view switching, fullscreen & density settings, export button, and pagination.
 */
const TwdTable = ({
  data,
  initialRender = true,
  timeout = 400,
  classNames = {},
  columnCallBack = () => {},
  handleFilterChange = () => {},
  defaultLimit = 50,
  defaultView = "list",
  count = 1,
  tabs = {},
  settings = true,
  toolbar = true,
  showViewSwitcher = true,
  pagination = true,
  selectable = false,
  facedFilter = [
    {
      type: "text",
      icon: Search,
      placeholder: "Search...",
      name: "search",
    },
  ],
  filters: filtersActions,
  selectableOptions = [],
  selectedIds = [],
  defaultValues = {},
  onSortChange = false,
  loading = false,
  loadingOverlay = true,
  resetExpandedRow,
  export: exportConfig = null,
  ...props
}) => {
  const [tableSettings, setTableSettings] = useState({
    enableFullScreen: false,
    enableRowDense: true,
    enableSorting: true,
  });

  const [globalFilter, setGlobalFilter] = useState("");
  const [sorting, setSorting] = useState([]);
  const [viewType, setViewType] = useState(defaultView);
  const [columnVisibility, setColumnVisibility] = useState({});
  const [columnPinning, setColumnPinning] = useState({});

  useEffect(() => {
    const visibility = {};
    for (const col of data?.columns || []) {
      if (col.defaultHiding && col?.enableHiding) {
        visibility[col.field] = false;
      }
    }
    if (Object.keys(visibility).length > 0) {
      setColumnVisibility(visibility);
    }
  }, []);

  const [filters, setFilters] = useState({ ...defaultValues });
  const previousFiltersRef = useRef(JSON.stringify(defaultValues));
  const [sortFilter, setSortFilter] = useState({});
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(defaultLimit);
  const [newDataLoaded, setNewDataLoaded] = useState(() => Date.now());
  const [expanded, setExpanded] = useState({});
  const [expandedRowActions, setExpandedRowActions] = useState({});

  const resetExpandedRows = useCallback(() => {
    setExpanded({});
    setExpandedRowActions((prev) =>
      Object.fromEntries(
        Object.entries(prev).map(([key, value]) => [
          key,
          value?.children
            ? { ...value, isOpen: false }
            : isValidElement(value)
              ? cloneElement(value, { isOpen: false })
              : value,
        ])
      )
    );
  }, []);

  const handleReset = () => {
    setFilters({ ...defaultValues });
  };

  const pageCount = useMemo(() => {
    const safeCount = count === 0 ? 1 : count;
    return Math.ceil(safeCount / limit);
  }, [count, limit]);

  useDidUpdate(() => {
    setNewDataLoaded(Date.now());
  }, [data?.rows]);

  useDidUpdate(() => {
    resetExpandedRows();
  }, [resetExpandedRow]);

  const serialOffset = useMemo(() => {
    return (page - 1) * limit;
  }, [newDataLoaded, page, limit]);

  const columns = useMemo(
    () =>
      GenerateColumns({
        columns: data?.columns,
        serialOffset,
        selectable,
        selectedIds,
      }),
    [serialOffset, selectable, data?.columns, selectedIds]
  );

  const rows = useMemo(
    () => (Array.isArray(data?.rows) ? data.rows : []),
    [data?.rows]
  );
  const hasData = rows.length > 0;
  const showSkeletons = loading && !hasData;
  const timeoutRef = useRef(null);
  const lastTriggerRef = useRef({
    // When the parent fetches on mount, this query is already being loaded.
    filters: initialRender ? null : { ...defaultValues },
    page: initialRender ? null : 1,
    limit: initialRender ? null : defaultLimit,
    sortBy: undefined,
    sortByIn: undefined,
  });

  const handleBouncer = useCallback(
    (nextFilters, nextPage, nextLimit, nextSortFilter) => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }

      timeoutRef.current = setTimeout(() => {
        handleFilterChange(nextFilters, nextPage, nextLimit, nextSortFilter);
        lastTriggerRef.current = {
          filters: nextFilters,
          page: nextPage,
          limit: nextLimit,
          ...nextSortFilter,
        };
      }, timeout);
    },
    [handleFilterChange, timeout]
  );

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const table = useTableEngine({
    data: rows,
    columns,
    state: {
      globalFilter,
      sorting,
      columnVisibility,
      columnPinning,
      tableSettings,
      viewType,
      filters,
      expanded,
      expandedRowActions,
      setExpandedRowActions,
    },
    meta: {
      updateData: ({ type, value, row }) => {
        const doc = row.original;
        columnCallBack({
          type,
          id: doc?._id ?? row.index,
          status: value,
          doc,
        });
      },
      setTableSettings,
      filtersActions,
      filters,
      sortFilter,
      setFilters,
      setViewType,
      tabs,
      isChildren: Boolean(props.children),
      showViewSwitcher,
      pageCount,
      settings,
      defaultLimit,
    },
    enableSorting: tableSettings.enableSorting,
    onGlobalFilterChange: setGlobalFilter,
    onColumnVisibilityChange: setColumnVisibility,
    onColumnPinningChange: setColumnPinning,
    onExpandedChange: setExpanded,
    pageCount,
    manualSorting: Boolean(onSortChange),
    onSortingChange: setSorting,
    enableRowSelection: (row) => {
      const rowId = row.original?._id ?? row.id ?? row.index;
      return !selectedIds.includes(rowId);
    },
  });

  useDidUpdate(() => {
    const headers = table.getAllColumns();
    const mappedSorting = sorting.map((sortItem) => {
      const header = headers.find((h) => h.id === sortItem.id);
      const sortingKey = header?.columnDef?.sortingKey || sortItem.id;
      return {
        sortBy: sortingKey,
        sortByIn: sortItem.desc ? "desc" : "asc",
      };
    });

    setSortFilter(mappedSorting?.[0] ?? {});

    if (typeof onSortChange === "function") {
      onSortChange(toQueryString(mappedSorting?.[0]));
    }
  }, [sorting]);

  useEffect(() => {
    const filterKey = JSON.stringify(filters);
    if (previousFiltersRef.current !== filterKey) {
      previousFiltersRef.current = filterKey;
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      if (page !== 1) {
        table.setPageIndex(0);
        setPage(1);
        return;
      }
    }
    // Deleting the last row on a page can shrink the result without changing
    // the query. Clamp before deduplication, once the response has settled.
    if (page > pageCount) {
      if (!loading) {
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        table.setPageIndex(0);
        setPage(1);
      }
      return;
    }
    const hasChanged =
      JSON.stringify(lastTriggerRef.current.filters) !==
        JSON.stringify(filters) ||
      lastTriggerRef.current.page !== page ||
      lastTriggerRef.current.limit !== limit ||
      lastTriggerRef.current.sortBy !== sortFilter?.sortBy ||
      lastTriggerRef.current.sortByIn !== sortFilter?.sortByIn;

    if (!hasChanged) return;

    table?.resetRowSelection();

    if (page <= pageCount) {
      handleBouncer(filters, page, limit, sortFilter);
    } else {
      table.setPageIndex(0);
      setPage(1);
    }
  }, [filters, limit, page, pageCount, sortFilter, loading]);

  useDidUpdate(() => table.resetRowSelection(), [pagination]);
  useLockScrollbar(tableSettings.enableFullScreen);

  if (selectable && selectableOptions.length === 0) {
    console.error(
      "Invalid prop: 'selectableOptions' must be a non-empty array when 'selectable' is enabled."
    );
    return null;
  }

  const isSelected =
    table.getIsSomeRowsSelected() || table.getIsAllRowsSelected();

  return (
    <div
      className={cn(
        "flex w-full flex-col bg-transparent",
        tableSettings.enableFullScreen &&
          "fixed inset-0 z-[60] h-screen bg-gray-50 p-4 sm:p-6 overflow-y-auto",
        classNames?.root
      )}
    >
      {toolbar && (
        <Toolbar
          table={table}
          facedFilter={facedFilter}
          filters={filters}
          setFilters={setFilters}
          handleReset={handleReset}
          export={exportConfig}
          loading={loading}
          count={count}
        />
      )}

      <div
        className={cn(
          "relative flex min-h-0 grow flex-col",
          tableSettings.enableFullScreen && "overflow-y-auto"
        )}
      >
        {viewType === "list" && (
          <ListView
            table={table}
            flexRender={flexRender}
            columns={columns}
            classNames={classNames}
            loading={showSkeletons}
            skeletonRows={Math.min(limit, 10)}
            loadingOverlay={loadingOverlay}
            showOverlay={loading && hasData}
          />
        )}

        {viewType === "grid" && (
          <GridView
            table={table}
            columns={columns}
            flexRender={flexRender}
            loading={showSkeletons}
            skeletonCount={Math.min(limit, 8)}
            loadingOverlay={loadingOverlay}
            showOverlay={loading && hasData}
            {...props}
          />
        )}

        <SelectedRowsActions
          table={table}
          selectableOptions={selectableOptions}
        />

        {pagination && !isSelected ? (
          <div className="px-1 pt-3">
            <PaginationSection
              count={count}
              limit={limit}
              table={table}
              setLimit={setLimit}
              setPage={setPage}
              loading={showSkeletons}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default memo(TwdTable);
