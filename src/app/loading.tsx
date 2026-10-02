import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() { return <div className="loading-state" role="status" aria-label="正在加载记录"><Skeleton className="h-8 w-48" /><Skeleton className="h-10 w-full" /><Skeleton className="h-72 w-full" /><span className="sr-only">正在加载记录</span></div>; }
