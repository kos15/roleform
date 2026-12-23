import { Skeleton } from "@/components/ui";

export default function Loading() {
  return (
    <div className="mx-auto max-w-[860px]" role="status" aria-label="Loading the lessons">
      <Skeleton className="mb-4 h-4 w-24" />
      <Skeleton className="mb-10 h-12 w-full max-w-[560px]" />
      <div className="space-y-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-20 w-full" />
        ))}
      </div>
    </div>
  );
}
