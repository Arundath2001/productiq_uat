/* eslint-disable react/prop-types */
import { Skeleton } from "./TwdTable/ui";

export default function SeaListSkeleton({ limit = 10, label = "Loading records" }) {
  return <div className="mt-4" role="status" aria-label={label}>
    <span className="sr-only">{label}...</span>
    <div aria-hidden="true">{Array.from({ length: Math.min(limit, 10) }, (_, index) => (
      <div key={index} className="mb-2.5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <Skeleton className="size-9 shrink-0 rounded-lg" />
          <div className="min-w-0 flex-1 space-y-2"><Skeleton className="h-4 w-48 max-w-full" /><Skeleton className="h-3 w-32" /></div>
        </div>
        <div className="flex items-center gap-3"><Skeleton className="hidden h-3 w-36 lg:block" /><Skeleton className="h-8 w-20 rounded-xl" /><Skeleton className="size-4 rounded" /></div>
      </div>
    ))}</div>
  </div>;
}
