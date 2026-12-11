import { Search } from 'lucide-react';

export default function SearchFields({
  searchQuery,
  setSearchQuery,
  showDateFilter = true,
  startDate,
  setStartDate,
  endDate,
  setEndDate,
  placeholder,
}) {
  return (
    <div className="mt-5 flex flex-wrap items-center gap-3 rounded-xl bg-white px-3.5 py-5">
      {showDateFilter && (
        <>
          <input
            type="date"
            aria-label="Start date"
            value={startDate || ''}
            onChange={(e) => setStartDate?.(e.target.value)}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-800 focus:border-blue-600 focus:outline-none"
          />
          <input
            type="date"
            aria-label="End date"
            value={endDate || ''}
            onChange={(e) => setEndDate?.(e.target.value)}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-800 focus:border-blue-600 focus:outline-none"
          />
        </>
      )}
      <div className="relative min-w-40 flex-1">
        <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
          <Search size={16} />
        </div>
        <input
          type="text"
          aria-label="Search"
          placeholder={placeholder}
          value={searchQuery || ''}
          onChange={(e) => setSearchQuery?.(e.target.value)}
          className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-3 text-sm text-gray-800 placeholder:text-gray-400 focus:border-blue-600 focus:outline-none"
        />
      </div>
      <button
        type="button"
        className="rounded-lg border border-gray-300 px-3 py-2 text-sm hover:bg-gray-50 cursor-pointer"
        onClick={() => {
          setSearchQuery?.('');
          setStartDate?.('');
          setEndDate?.('');
        }}
      >
        Clear
      </button>
    </div>
  );
}
