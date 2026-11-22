"use client";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const FINANCIAL_CARDS = ["disbursed", "undisbursed"] as const;
const IMBURSEMENT_TILES = ["total", "released", "pending"] as const;
const ACADEMIC_CARDS = ["grades", "enrollment", "graduating"] as const;
const STANDING_TILES = ["good", "watch", "flagged"] as const;
const YEAR_LEVEL_TILES = ["y1", "y2", "y3", "y4", "y5", "y6"] as const;
const FILTER_TABS = [
  { key: "all", width: "w-24" },
  { key: "undisbursed", width: "w-26" },
  { key: "unsubmitted", width: "w-34" },
  { key: "not-enrolled", width: "w-26" },
  { key: "graduating", width: "w-24" },
] as const;
const TABLE_HEADERS = [
  { key: "scholar", align: "justify-start", width: "w-20" },
  { key: "school", align: "justify-start", width: "w-32" },
  { key: "year", align: "justify-center", width: "w-18" },
  { key: "enrollment", align: "justify-center", width: "w-20" },
  { key: "grades", align: "justify-center", width: "w-22" },
  { key: "disbursement", align: "justify-end", width: "w-24" },
] as const;
const ROSTER_ROWS = ["r1", "r2", "r3", "r4", "r5"] as const;

function SectionHeaderSkeleton({
  titleWidth,
  subtitleWidth,
}: {
  titleWidth: string;
  subtitleWidth: string;
}) {
  return (
    <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between p-5 pb-3 border-b border-line/50 gap-2">
      <div className="flex items-center gap-2.5">
        <Skeleton className="size-8.5 shrink-0 rounded-xl bg-muted/80" />
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <Skeleton className={`h-4 ${titleWidth} bg-muted/80`} />
            <Skeleton className="h-5 w-28 rounded-full bg-muted/70" />
          </div>
          <Skeleton className={`h-3 ${subtitleWidth} bg-muted/60`} />
        </div>
      </div>
      <Skeleton className="h-8 w-22 rounded-lg bg-muted/70 self-start sm:self-center" />
    </CardHeader>
  );
}

function NarrativeSkeleton() {
  return (
    <div className="rounded-xl border border-line/60 bg-muted/20 p-4 space-y-2">
      <div className="flex items-center gap-1.5">
        <Skeleton className="size-3.5 rounded-full bg-muted/80" />
        <Skeleton className="h-3.5 w-32 bg-muted/80" />
      </div>
      <Skeleton className="h-3 w-full bg-muted/60" />
      <Skeleton className="h-3 w-4/5 bg-muted/60" />
    </div>
  );
}

export function AnalyticsSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      {/* 1. Financial Aspect Card Skeleton */}
      <Card className="rounded-2xl border-line/80 bg-white shadow-2xs overflow-hidden">
        <SectionHeaderSkeleton titleWidth="w-56" subtitleWidth="w-64" />
        <CardContent className="p-5 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {FINANCIAL_CARDS.map((key) => (
              <div
                key={key}
                className="rounded-xl border border-line/70 bg-[#FAF8F5]/80 p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Skeleton className="size-4 rounded-full bg-muted/80" />
                    <Skeleton className="h-3.5 w-32 bg-muted/80" />
                  </div>
                  <Skeleton className="h-5 w-20 rounded-full bg-muted/70" />
                </div>
                <div className="flex items-baseline justify-between">
                  <Skeleton className="h-8 w-20 bg-muted/80" />
                  <Skeleton className="h-3.5 w-28 bg-muted/60" />
                </div>
                <div className="space-y-1.5">
                  <Skeleton className="h-2 w-full rounded-full bg-muted/70" />
                  <Skeleton className="h-2.5 w-3/4 bg-muted/50" />
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-line/80 bg-white p-4 space-y-3">
            <div className="flex items-center justify-between">
              <Skeleton className="h-3.5 w-48 bg-muted/80" />
              <Skeleton className="h-3 w-28 bg-muted/60" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {IMBURSEMENT_TILES.map((key) => (
                <div
                  key={key}
                  className="p-3 rounded-lg border border-line/60 bg-[#FAF8F5]/50 space-y-2"
                >
                  <Skeleton className="h-3 w-28 bg-muted/70" />
                  <Skeleton className="h-6 w-32 bg-muted/80" />
                  <Skeleton className="h-2.5 w-36 bg-muted/60" />
                </div>
              ))}
            </div>
          </div>

          <NarrativeSkeleton />
        </CardContent>
      </Card>

      {/* 2. Academic Aspect Card Skeleton */}
      <Card className="rounded-2xl border-line/80 bg-white shadow-2xs overflow-hidden">
        <SectionHeaderSkeleton titleWidth="w-64" subtitleWidth="w-72" />
        <CardContent className="p-5 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {ACADEMIC_CARDS.map((key) => (
              <div
                key={key}
                className="rounded-xl border border-line/70 bg-[#FAF8F5]/80 p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Skeleton className="size-4 rounded-full bg-muted/80" />
                    <Skeleton className="h-3.5 w-28 bg-muted/80" />
                  </div>
                  <Skeleton className="h-5 w-18 rounded-full bg-muted/70" />
                </div>
                <div className="flex items-baseline justify-between">
                  <Skeleton className="h-8 w-20 bg-muted/80" />
                  <Skeleton className="h-3.5 w-24 bg-muted/60" />
                </div>
                <div className="space-y-1.5">
                  <Skeleton className="h-2 w-full rounded-full bg-muted/70" />
                  <Skeleton className="h-2.5 w-2/3 bg-muted/50" />
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Academic Standing & Retention */}
            <div className="rounded-xl border border-line/70 bg-white p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Skeleton className="size-4 rounded-full bg-muted/80" />
                  <Skeleton className="h-3.5 w-44 bg-muted/80" />
                </div>
                <Skeleton className="h-3 w-24 bg-muted/60" />
              </div>
              <div className="grid grid-cols-3 gap-2 pt-1">
                {STANDING_TILES.map((key) => (
                  <div
                    key={key}
                    className="p-2.5 rounded-lg border border-line/60 bg-[#FAF8F5]/60 flex flex-col items-center space-y-1.5"
                  >
                    <Skeleton className="h-3 w-20 bg-muted/70" />
                    <Skeleton className="h-6 w-10 bg-muted/80" />
                    <Skeleton className="h-2.5 w-16 bg-muted/60" />
                  </div>
                ))}
              </div>
            </div>

            {/* Year-Level Distribution (1st Year - 6th Year) */}
            <div className="rounded-xl border border-line/70 bg-white p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Skeleton className="size-4 rounded-full bg-muted/80" />
                  <Skeleton className="h-3.5 w-36 bg-muted/80" />
                </div>
                <Skeleton className="h-3 w-24 bg-muted/60" />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                {YEAR_LEVEL_TILES.map((key) => (
                  <div
                    key={key}
                    className="p-2 rounded-lg border border-line/60 bg-[#FAF8F5]/60 flex flex-col items-center space-y-1.5"
                  >
                    <Skeleton className="h-3 w-14 bg-muted/70" />
                    <Skeleton className="h-5 w-8 bg-muted/80" />
                    <Skeleton className="h-2.5 w-10 bg-muted/60" />
                  </div>
                ))}
              </div>
            </div>
          </div>

          <NarrativeSkeleton />
        </CardContent>
      </Card>

      {/* 3. Scholar Operational Roster Table Skeleton */}
      <Card className="rounded-2xl border-line/80 bg-white shadow-2xs overflow-hidden">
        <CardHeader className="p-5 pb-3 border-b border-line/50 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Skeleton className="size-8.5 shrink-0 rounded-xl bg-muted/80" />
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <Skeleton className="h-4 w-44 bg-muted/80" />
                  <Skeleton className="h-5 w-28 rounded-full bg-muted/70" />
                </div>
                <Skeleton className="h-3 w-64 bg-muted/60" />
              </div>
            </div>
            <Skeleton className="h-8.5 w-full sm:w-64 rounded-xl bg-muted/70" />
          </div>

          <div className="flex items-center gap-2 overflow-hidden pt-1">
            {FILTER_TABS.map((tab) => (
              <Skeleton
                key={tab.key}
                className={`h-7.5 ${tab.width} shrink-0 rounded-lg bg-muted/70`}
              />
            ))}
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <div className="min-w-[680px]">
              <div className="grid grid-cols-6 gap-4 bg-[#FAF8F5]/60 border-b border-line/60 px-5 py-3">
                {TABLE_HEADERS.map((col) => (
                  <div key={col.key} className={`flex ${col.align}`}>
                    <Skeleton className={`h-3.5 ${col.width} bg-muted/80`} />
                  </div>
                ))}
              </div>

              <div className="divide-y divide-line/40">
                {ROSTER_ROWS.map((key) => (
                  <div
                    key={key}
                    className="grid grid-cols-6 items-center gap-4 px-5 py-3.5"
                  >
                    <div className="space-y-1.5">
                      <Skeleton className="h-3.5 w-32 bg-muted/80" />
                      <Skeleton className="h-3 w-36 bg-muted/60" />
                      <Skeleton className="h-2.5 w-24 bg-muted/50" />
                    </div>
                    <div className="space-y-1.5">
                      <Skeleton className="h-3.5 w-36 bg-muted/70" />
                      <Skeleton className="h-3 w-28 bg-muted/50" />
                    </div>
                    <div className="flex justify-center">
                      <Skeleton className="h-5 w-18 rounded-full bg-muted/70" />
                    </div>
                    <div className="flex justify-center">
                      <Skeleton className="h-5 w-20 rounded-full bg-muted/70" />
                    </div>
                    <div className="flex flex-col items-center space-y-1">
                      <Skeleton className="h-5 w-20 rounded-full bg-muted/70" />
                      <Skeleton className="h-2.5 w-14 bg-muted/50" />
                    </div>
                    <div className="flex flex-col items-end space-y-1">
                      <Skeleton className="h-5 w-20 rounded-full bg-muted/70" />
                      <Skeleton className="h-3 w-16 bg-muted/60" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
