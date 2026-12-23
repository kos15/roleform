import { Skeleton } from "@/components/ui";

export default function Loading() {
  return (
    <div className="mx-auto max-w-[860px]" role="status" aria-label="Loading the lesson">
      <Skeleton className="mb-4 h-4 w-24" />
      <Skeleton className="mb-8 h-12 w-full max-w-[420px]" />
      <Skeleton className="mb-6 h-40 w-full" />
      <Skeleton className="h-72 w-full" />
    </div>
  );
}
