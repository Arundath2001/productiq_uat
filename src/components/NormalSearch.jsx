import { Search, XCircle } from 'lucide-react';

export default function NormalSearch({ searchQuery, setSearchQuery }) {
  return (
    <div className="relative w-96 max-w-full">
      <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
        <Search className="size-4 text-gray-400" />
      </div>
      <input
        type="text"
        aria-label="Search"
        placeholder="search"
        value={searchQuery || ''}
        onChange={(event) => setSearchQuery?.(event.target.value)}
        className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-9 pr-9 text-sm text-gray-800 placeholder:text-gray-400 focus:border-blue-600 focus:outline-none"
      />
      {searchQuery && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => setSearchQuery?.('')}
          className="absolute inset-y-0 right-0 flex items-center p-2 text-gray-400 hover:text-gray-600 cursor-pointer"
        >
          <XCircle size={18} />
        </button>
      )}
    </div>
  );
}
