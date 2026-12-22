import { Skeleton } from "@/components/ui";

export default function Loading() {
  return (
    <div className="workbench-frame" role="status" aria-label="Loading the problem">
      <Skeleton className="mb-4 h-10 w-48" />
      <div className="workbench">
        <Skeleton className="h-full min-h-64 w-full" />
        <Skeleton className="h-full min-h-64 w-full" />
        <Skeleton className="h-full min-h-40 w-full" />
      </div>
    </div>
  );
}
