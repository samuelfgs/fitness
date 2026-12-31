import { Skeleton } from "@/components/ui/Skeleton";
import BottomNav from "@/components/BottomNav";

export default function DashboardLoading() {
  return (
    <div className="min-h-screen bg-background pb-32">
      <div className="max-w-md mx-auto pt-8 px-6 space-y-6">
        <header className="flex justify-between items-center">
          <div className="space-y-2">
            <Skeleton className="h-8 w-44 rounded-lg" />
            <Skeleton className="h-4 w-36 rounded-lg" />
          </div>
          <Skeleton className="h-12 w-12 rounded-2xl" />
        </header>

        <div className="grid grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-[140px] bg-card p-5 rounded-[2rem] border border-border flex flex-col justify-between"
            >
              <Skeleton className="h-3 w-16 rounded-full" />
              <Skeleton className="h-10 w-20 rounded-lg" />
              <Skeleton className="h-3 w-24 rounded-full" />
            </div>
          ))}
          <Skeleton className="h-[116px] col-span-2 rounded-[2rem]" />
          <Skeleton className="h-[78px] col-span-2 rounded-[2rem]" />
        </div>

        <div>
          <div className="flex justify-between items-center mb-5">
            <Skeleton className="h-7 w-40 rounded-lg" />
            <Skeleton className="h-8 w-24 rounded-xl" />
          </div>
          <Skeleton className="h-24 w-full rounded-3xl" />
        </div>
      </div>
      <BottomNav />
    </div>
  );
}
