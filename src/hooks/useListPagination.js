import { useEffect, useState } from "react";

// Pagination for lists whose API returns the complete collection.
export default function useListPagination(rows, filterKey = "", defaultLimit = 25) {
  const [selection, setSelection] = useState({ page: 1, filterKey });
  const [limit, setLimit] = useState(defaultLimit);
  const totalPages = Math.max(1, Math.ceil(rows.length / limit));
  const page = selection.filterKey === filterKey
    ? Math.min(selection.page, totalPages) : 1;

  useEffect(() => {
    setSelection((previous) => previous.page === page && previous.filterKey === filterKey
      ? previous : { page, filterKey });
  }, [page, filterKey]);

  const visibleRows = rows.slice((page - 1) * limit, page * limit);
  return {
    visibleRows,
    paginationProps: {
      count: rows.length, currentPage: page, totalPages, limit,
      visibleCount: visibleRows.length,
      setPage: (nextPage) => setSelection({ page: nextPage, filterKey }),
      setLimit: (nextLimit) => {
        setLimit(nextLimit);
        setSelection({ page: 1, filterKey });
      },
    },
  };
}
