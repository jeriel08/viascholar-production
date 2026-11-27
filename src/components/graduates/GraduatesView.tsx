"use client";

import { Award, Building2, Calendar, ExternalLink, Eye, GraduationCap, ScrollText, Wallet } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArchivePagination } from "@/components/archive/ArchivePagination";
import { formatArchiveDate } from "@/components/archive/types";
import { PageHeader } from "@/components/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useSocketEvent } from "@/contexts/SocketContext";
import { ApiError } from "@/lib/api";
import { type GraduatedScholarProfile, type GraduatesSummaryStats, listGraduates } from "@/lib/api/archive";
import { GraduateDetailDrawer } from "./GraduateDetailDrawer";

const SKELETON_ROWS = ["grad-sk-1", "grad-sk-2", "grad-sk-3", "grad-sk-4", "grad-sk-5"];

function formatCurrency(amount: number): string {
  return `₱${Math.round(amount || 0).toLocaleString("en-PH")}`;
}

export function GraduatesView() {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [year, setYear] = useState("ALL");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<GraduatedScholarProfile[]>([]);
  const [availableYears, setAvailableYears] = useState<string[]>([]);
  const [summary, setSummary] = useState<GraduatesSummaryStats>({
    totalGraduates: 0,
    totalSupportAmount: 0,
    uniqueSchoolsCount: 0,
    latestGraduationYear: null,
  });
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1, page: 1 });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [selected, setSelected] = useState<GraduatedScholarProfile | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  const handleYearChange = (value: string) => {
    setYear(value);
    setPage(1);
  };

  useEffect(() => {
    void refreshKey;
    let alive = true;
    const load = async () => {
      setLoading(true);
      setLoadError("");
      try {
        const result = await listGraduates({
          year,
          search: debouncedSearch,
          page,
          limit: 10,
        });
        if (!alive) return;
        setRows(result.data);
        setAvailableYears(result.availableYears || []);
        setSummary(
          result.summary || {
            totalGraduates: result.total,
            totalSupportAmount: 0,
            uniqueSchoolsCount: 0,
            latestGraduationYear: null,
          },
        );
        setPagination({
          total: result.total,
          totalPages: result.totalPages,
          page: result.page,
        });
      } catch (err) {
        if (!alive) return;
        setRows([]);
        setPagination({ total: 0, totalPages: 1, page: 1 });
        setLoadError(err instanceof ApiError ? err.message : "Failed to load graduated scholars.");
      } finally {
        if (alive) setLoading(false);
      }
    };
    void load();
    return () => {
      alive = false;
    };
  }, [year, debouncedSearch, page, refreshKey]);

  const triggerRefresh = useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  useSocketEvent("scholar:archived", triggerRefresh);
  useSocketEvent("scholar:restored", triggerRefresh);

  return (
    <div className="min-h-full bg-[#faf8f5]">
      <PageHeader
        title="Graduates"
        subtitle="Alumni scholars who successfully completed their degree under the scholarship program."
        searchValue={search}
        onSearchChange={handleSearchChange}
        searchPlaceholder="Search graduate, school, course..."
      />

      <div className="px-5 pt-6 pb-24 md:px-10 space-y-5">
        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="rounded-2xl! border-line bg-white shadow-va-sm">
            <CardContent className="flex items-center gap-3.5 px-5 py-4">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                <GraduationCap className="size-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Total Graduates
                </p>
                <p className="text-xl font-black text-navy">{summary.totalGraduates}</p>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl! border-line bg-white shadow-va-sm">
            <CardContent className="flex items-center gap-3.5 px-5 py-4">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-navy/10 text-navy">
                <Building2 className="size-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Partner Schools
                </p>
                <p className="text-xl font-black text-navy">{summary.uniqueSchoolsCount}</p>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl! border-line bg-white shadow-va-sm">
            <CardContent className="flex items-center gap-3.5 px-5 py-4">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-bg text-warn">
                <Wallet className="size-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Total Tuition Supported
                </p>
                <p className="text-xl font-black text-navy truncate">{formatCurrency(summary.totalSupportAmount)}</p>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl! border-line bg-white shadow-va-sm">
            <CardContent className="flex items-center gap-3.5 px-5 py-4">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <Award className="size-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Latest Batch</p>
                <p className="text-xl font-black text-navy">
                  {summary.latestGraduationYear ? `Class of ${summary.latestGraduationYear}` : "—"}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Toolbar */}
        <Card className="rounded-2xl! border-line bg-white shadow-va-sm">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <ScrollText className="size-4 text-navy" />
              <span>
                Showing <span className="font-semibold text-navy">{pagination.total}</span> graduated{" "}
                {pagination.total === 1 ? "scholar" : "scholars"} · Historical records and dossiers preserved.
              </span>
            </div>

            <Select value={year} onValueChange={handleYearChange}>
              <SelectTrigger
                aria-label="Filter by graduation year"
                className="h-9 w-48 rounded-full border-line bg-tint/50 text-xs font-medium text-navy data-[placeholder]:text-muted-foreground"
              >
                <Calendar className="mr-1 size-3.5 text-navy" />
                <SelectValue placeholder="All years" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL" className="text-xs">
                  All graduation years
                </SelectItem>
                {availableYears.map((y) => (
                  <SelectItem key={y} value={y} className="text-xs">
                    Class of {y}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        {/* Graduates Table */}
        <Card className="rounded-[18px]! border-line bg-white shadow-va-sm">
          <CardContent className="px-0!">
            {loading ? (
              <div className="divide-y divide-line px-6 py-2">
                {SKELETON_ROWS.map((key) => (
                  <div key={key} className="flex items-center gap-4 py-4">
                    <div className="w-52 shrink-0">
                      <Skeleton className="mb-2 h-3.5" />
                      <Skeleton className="h-3 w-2/3" />
                    </div>
                    <Skeleton className="h-4 w-36 shrink-0" />
                    <Skeleton className="h-4 w-24 shrink-0" />
                    <Skeleton className="h-4 w-24 shrink-0" />
                    <Skeleton className="h-4 w-20 shrink-0" />
                  </div>
                ))}
              </div>
            ) : loadError ? (
              <div className="flex flex-col items-center gap-4 px-6 py-12 text-center">
                <p className="text-sm font-medium text-[#8a3a2e]">{loadError}</p>
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 px-4 text-xs text-navy"
                  onClick={() => setRefreshKey((k) => k + 1)}
                >
                  Retry loading graduates
                </Button>
              </div>
            ) : (
              <Table className="text-sm!">
                <TableHeader>
                  <TableRow className="border-b border-line hover:bg-transparent">
                    <TableHead className="pl-6 text-left! text-xs font-bold! uppercase tracking-wider text-[#8a8a84]!">
                      Graduate
                    </TableHead>
                    <TableHead className="text-left! text-xs font-bold! uppercase tracking-wider text-[#8a8a84]!">
                      School
                    </TableHead>
                    <TableHead className="text-center! text-xs font-bold! uppercase tracking-wider text-[#8a8a84]!">
                      Tenure
                    </TableHead>
                    <TableHead className="text-right! text-xs font-bold! uppercase tracking-wider text-[#8a8a84]!">
                      Total Support
                    </TableHead>
                    <TableHead className="text-center! text-xs font-bold! uppercase tracking-wider text-[#8a8a84]!">
                      Graduated
                    </TableHead>
                    <TableHead className="pr-6 text-center! text-xs font-bold! uppercase tracking-wider text-[#8a8a84]!">
                      Action
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="h-36 text-center text-sm text-muted-foreground">
                        {search.trim() || year !== "ALL"
                          ? "No graduated scholars match the selected filters."
                          : "No graduated scholars recorded yet."}
                      </TableCell>
                    </TableRow>
                  ) : (
                    rows.map((row) => (
                      <TableRow
                        key={row.profile_id}
                        onClick={() => {
                          setSelected(row);
                          setDrawerOpen(true);
                        }}
                        className="cursor-pointer transition-colors hover:bg-[#faf8f5]"
                      >
                        <TableCell className="whitespace-normal! py-4 pl-6 text-left!">
                          <p className="text-[0.92rem] font-bold text-navy">
                            {row.first_name} {row.last_name}
                          </p>
                          <p className="mt-0.5 text-xs text-[#9a9a94]">
                            {row.course_of_study || "—"} · {row.student_number || row.user.email}
                          </p>
                        </TableCell>
                        <TableCell className="whitespace-normal! py-4 text-left! text-xs font-medium text-navy/85">
                          <p>{row.school_name || row.school?.school_name || "—"}</p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {row.scholarship_track?.replaceAll("_", " ") || "Academic Track"}
                          </p>
                        </TableCell>
                        <TableCell className="py-4 text-center!">
                          <p className="text-xs font-semibold text-navy">
                            {row.active_years_span ? `SY ${row.active_years_span}` : "—"}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {row.terms_completed} {row.terms_completed === 1 ? "term" : "terms"}
                          </p>
                        </TableCell>
                        <TableCell className="py-4 text-right! text-xs font-bold text-navy">
                          {formatCurrency(row.total_disbursed)}
                        </TableCell>
                        <TableCell className="py-4 text-center!">
                          <div className="inline-flex flex-col items-center gap-0.5">
                            <Badge className="bg-emerald-100 text-emerald-800 border-none font-bold text-[10px]">
                              {row.graduation_year ? `Class of ${row.graduation_year}` : "Graduated"}
                            </Badge>
                            <span className="text-[11px] text-muted-foreground">
                              {formatArchiveDate(row.archived_at)}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="py-4 pr-6 text-center!">
                          <div className="inline-flex items-center justify-center gap-1.5">
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              className="size-8.5 rounded-full border-line bg-white hover:bg-tint"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelected(row);
                                setDrawerOpen(true);
                              }}
                              aria-label="Quick view graduate"
                            >
                              <Eye className="size-3.5 text-[#7a7a74]" />
                            </Button>
                            <Button
                              asChild
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-8.5 rounded-full border-line bg-white px-3 text-xs font-semibold text-navy hover:bg-tint"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Link href={`/Graduates/${row.profile_id}`}>
                                <ExternalLink className="mr-1 size-3" />
                                Dossier
                              </Link>
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <ArchivePagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          total={pagination.total}
          onPageChange={setPage}
          label="graduates"
        />
      </div>

      <GraduateDetailDrawer
        graduate={selected}
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        onRestored={() => setRefreshKey((k) => k + 1)}
      />
    </div>
  );
}
