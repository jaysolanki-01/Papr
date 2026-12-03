import { cn } from "@/lib/utils";

function Bone({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-md bg-muted",
        className
      )}
    />
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Bone className="h-7 w-40" />
          <Bone className="mt-2 h-4 w-56" />
        </div>
        <Bone className="h-9 w-28 rounded-md" />
      </div>
      <div className="rounded-lg border border-border">
        <div className="flex items-center gap-4 border-b border-border px-4 py-3">
          <Bone className="h-4 w-4" />
          <Bone className="h-4 w-32" />
          <Bone className="ml-auto h-4 w-20" />
          <Bone className="h-4 w-20" />
          <Bone className="h-4 w-16" />
        </div>
        {Array.from({ length: rows }).map((_, i) => (
          <div
            key={i}
            className="flex items-center gap-4 border-b border-border px-4 py-3 last:border-b-0"
          >
            <Bone className="h-4 w-4" />
            <Bone className="h-4 w-48" />
            <Bone className="ml-auto h-4 w-20" />
            <Bone className="h-4 w-24" />
            <Bone className="h-4 w-16" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Bone className="h-7 w-40" />
          <Bone className="mt-2 h-4 w-56" />
        </div>
        <div className="flex gap-2">
          <Bone className="h-9 w-24 rounded-md" />
          <Bone className="h-9 w-28 rounded-md" />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="rounded-lg border border-border p-6">
            <div className="flex items-center justify-between pb-2">
              <Bone className="h-4 w-24" />
              <Bone className="h-4 w-4" />
            </div>
            <Bone className="mt-3 h-8 w-20" />
            <Bone className="mt-2 h-3 w-32" />
          </div>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={i} className="rounded-lg border border-border">
            <div className="flex items-center justify-between p-6 pb-4">
              <Bone className="h-5 w-36" />
              <Bone className="h-4 w-16" />
            </div>
            <div className="space-y-3 px-6 pb-6">
              {Array.from({ length: 3 }).map((_, j) => (
                <div key={j} className="flex items-center justify-between rounded-md border border-border p-3">
                  <div>
                    <Bone className="h-4 w-40" />
                    <Bone className="mt-1.5 h-3 w-28" />
                  </div>
                  <div className="flex items-center gap-2">
                    <Bone className="h-4 w-20" />
                    <Bone className="h-5 w-16 rounded-full" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function FormSkeleton() {
  return (
    <div className="space-y-6">
      <div>
        <Bone className="h-7 w-48" />
        <Bone className="mt-2 h-4 w-64" />
      </div>
      <div className="max-w-2xl rounded-lg border border-border p-6">
        <div className="space-y-5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i}>
              <Bone className="mb-2 h-4 w-24" />
              <Bone className="h-10 w-full rounded-md" />
            </div>
          ))}
          <div className="flex gap-3 pt-2">
            <Bone className="h-10 w-24 rounded-md" />
            <Bone className="h-10 w-20 rounded-md" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Bone className="h-7 w-56" />
          <Bone className="mt-2 h-4 w-40" />
        </div>
        <div className="flex gap-2">
          <Bone className="h-9 w-20 rounded-md" />
          <Bone className="h-9 w-20 rounded-md" />
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          <div className="rounded-lg border border-border p-6">
            <Bone className="mb-4 h-5 w-32" />
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="flex justify-between py-2.5 border-b border-border last:border-0">
                <Bone className="h-4 w-24" />
                <Bone className="h-4 w-40" />
              </div>
            ))}
          </div>
        </div>
        <div className="space-y-4">
          <div className="rounded-lg border border-border p-6">
            <Bone className="mb-4 h-5 w-24" />
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="py-2">
                <Bone className="h-4 w-full" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function SettingsSkeleton() {
  return (
    <div className="space-y-6">
      <div>
        <Bone className="h-7 w-32" />
        <Bone className="mt-2 h-4 w-56" />
      </div>
      <div className="max-w-3xl space-y-6">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="rounded-lg border border-border p-6">
            <Bone className="mb-4 h-5 w-40" />
            <div className="space-y-4">
              {Array.from({ length: 2 }).map((_, j) => (
                <div key={j}>
                  <Bone className="mb-2 h-4 w-24" />
                  <Bone className="h-10 w-full rounded-md" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
