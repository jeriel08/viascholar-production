"use client";

import { AlertCircle, CheckCircle2, Clock, GraduationCap, Search, Users, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ScholarOperationalItem } from "@/lib/api/analytics";
import { formatYearLevelLabel } from "@/lib/validation";

interface ScholarStatusRosterTableProps {
  scholars: ScholarOperationalItem[];
  termLabel: string;
  isHistoricalTerm?: boolean;
}

type FilterTab = "ALL" | "UNDISBURSED" | "UNSUBMITTED_GRADES" | "NOT_ENROLLED" | "GRADUATING";

const PAGE_SIZE = 10;

export function ScholarStatusRosterTable({
  scholars,
  termLabel,
  isHistoricalTerm = false,
}: ScholarStatusRosterTableProps) {
  const [activeTab, setActiveTab] = useState<FilterTab>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);

  const counts = useMemo(() => {
    return {
      all: scholars.length,
      undisbursed: scholars.filter((s) => s.disbursementStatus !== "DISBURSED").length,
      unsubmittedGrades: scholars.filter((s) => s.gradeStatus === "UNSUBMITTED").length,
      notEnrolled: scholars.filter((s) => s.enrollmentStatus === "NOT_ENROLLED").length,
      graduating: scholars.filter((s) =>
        isHistoricalTerm ? Boolean(s.isGraduatedInTerm ?? s.archiveReason === "GRADUATED") : s.isGraduating,
      ).length,
    };
  }, [scholars, isHistoricalTerm]);

  const filteredScholars = useMemo(() => {
    let result = scholars;

    if (activeTab === "UNDISBURSED") {
      result = result.filter((s) => s.disbursementStatus !== "DISBURSED");
    } else if (activeTab === "UNSUBMITTED_GRADES") {
      result = result.filter((s) => s.gradeStatus === "UNSUBMITTED");
    } else if (activeTab === "NOT_ENROLLED") {
      result = result.filter((s) => s.enrollmentStatus === "NOT_ENROLLED");
    } else if (activeTab === "GRADUATING") {
      result = result.filter((s) =>
        isHistoricalTerm ? Boolean(s.isGraduatedInTerm ?? s.archiveReason === "GRADUATED") : s.isGraduating,
      );
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.email.toLowerCase().includes(q) ||
          s.school.toLowerCase().includes(q) ||
          s.course.toLowerCase().includes(q) ||
          s.track.toLowerCase().includes(q),
      );
    }

    return result;
  }, [scholars, activeTab, searchQuery, isHistoricalTerm]);

  const totalPages = Math.max(1, Math.ceil(filteredScholars.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedScholars = filteredScholars.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const handleTabChange = (tab: FilterTab) => {
    setActiveTab(tab);
    setPage(1);
  };

  const formatPhp = (val: number) => {
    return new Intl.NumberFormat("en-PH", {
      style: "currency",
      currency: "PHP",
      maximumFractionDigits: 0,
    }).format(val || 0);
  };

  return (
    <Card className="rounded-2xl border-line/80 bg-white shadow-2xs hover:shadow-xs transition-all overflow-hidden">
      <CardHeader className="p-5 pb-3 border-b border-line/50 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex size-8.5 items-center justify-center rounded-xl bg-[#0a4f42]/10 text-[#0a4f42]">
              <Users className="size-4" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm font-bold text-[#14213a]">Scholar Operational Roster</h2>
                <Badge variant="outline" className="text-[10px] bg-[#FAF8F5] text-muted-foreground border-line">
                  {termLabel}
                </Badge>
                {isHistoricalTerm && (
                  <Badge className="text-[10px] bg-slate-100 text-slate-700 border border-slate-200 font-semibold">
                    Historical Snapshot
                  </Badge>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground">
                Individual scholar statuses for disbursements, grades, and term enrollment
              </p>
            </div>
          </div>

          {/* Search bar */}
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-2.5 top-2.5 size-3.5 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search scholar, school, course..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              className="h-8.5 w-full rounded-xl border border-line bg-[#FAF8F5]/80 pl-8 pr-7 text-xs text-[#14213a] outline-none focus:border-[#0a4f42] focus:bg-white"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setPage(1);
                }}
                className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-[#14213a]"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-1 scrollbar-none">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => handleTabChange("ALL")}
            className={`h-7.5 px-3 rounded-lg text-xs font-semibold shrink-0 transition-colors ${
              activeTab === "ALL"
                ? "bg-[#14213a] text-white hover:bg-[#14213a]"
                : "text-muted-foreground hover:bg-[#FAF8F5] hover:text-[#14213a]"
            }`}
          >
            All Scholars ({counts.all})
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => handleTabChange("UNDISBURSED")}
            className={`h-7.5 px-3 rounded-lg text-xs font-semibold shrink-0 transition-colors ${
              activeTab === "UNDISBURSED"
                ? "bg-amber-600 text-white hover:bg-amber-600"
                : "text-muted-foreground hover:bg-[#FAF8F5] hover:text-[#14213a]"
            }`}
          >
            Undisbursed ({counts.undisbursed})
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => handleTabChange("UNSUBMITTED_GRADES")}
            className={`h-7.5 px-3 rounded-lg text-xs font-semibold shrink-0 transition-colors ${
              activeTab === "UNSUBMITTED_GRADES"
                ? "bg-rose-600 text-white hover:bg-rose-600"
                : "text-muted-foreground hover:bg-[#FAF8F5] hover:text-[#14213a]"
            }`}
          >
            {isHistoricalTerm ? "Missing Grades" : "Unsubmitted Grades"} ({counts.unsubmittedGrades})
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => handleTabChange("NOT_ENROLLED")}
            className={`h-7.5 px-3 rounded-lg text-xs font-semibold shrink-0 transition-colors ${
              activeTab === "NOT_ENROLLED"
                ? "bg-amber-700 text-white hover:bg-amber-700"
                : "text-muted-foreground hover:bg-[#FAF8F5] hover:text-[#14213a]"
            }`}
          >
            {isHistoricalTerm ? "No Enrollment" : "Not Enrolled"} ({counts.notEnrolled})
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => handleTabChange("GRADUATING")}
            className={`h-7.5 px-3 rounded-lg text-xs font-semibold shrink-0 transition-colors ${
              activeTab === "GRADUATING"
                ? "bg-[#0a4f42] text-white hover:bg-[#0a4f42]"
                : "text-muted-foreground hover:bg-[#FAF8F5] hover:text-[#14213a]"
            }`}
          >
            {isHistoricalTerm ? "Graduated" : "Graduating"} ({counts.graduating})
          </Button>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-[#FAF8F5]/60 text-muted-foreground">
              <TableRow className="border-b border-line/60">
                <TableHead className="text-xs font-bold text-[#14213a] pl-5 py-3">Scholar</TableHead>
                <TableHead className="text-xs font-bold text-[#14213a] py-3">Institution & Course</TableHead>
                <TableHead className="text-xs font-bold text-[#14213a] py-3 text-center">Year Level</TableHead>
                <TableHead className="text-xs font-bold text-[#14213a] py-3 text-center">Enrollment</TableHead>
                <TableHead className="text-xs font-bold text-[#14213a] py-3 text-center">Grade Report</TableHead>
                <TableHead className="text-xs font-bold text-[#14213a] pr-5 py-3 text-right">Disbursement</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-line/40">
              {filteredScholars.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-10 text-xs text-muted-foreground">
                    No scholars match the selected filter.
                  </TableCell>
                </TableRow>
              ) : (
                paginatedScholars.map((s) => (
                  <TableRow key={s.id} className="hover:bg-[#FAF8F5]/50 transition-colors">
                    {/* Scholar info */}
                    <TableCell className="pl-5 py-3">
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="font-bold text-xs text-[#14213a]">{s.name}</p>
                          {s.isArchived && (
                            <Badge
                              className={`border-none font-bold text-[10px] px-1.5 py-0 ${
                                s.archiveReason === "GRADUATED"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : s.archiveReason === "FAILED_SECOND_CHANCE" || s.archiveReason === "TERMINATED"
                                    ? "bg-rose-100 text-rose-800"
                                    : "bg-slate-100 text-slate-700"
                              }`}
                            >
                              {s.archiveReason === "GRADUATED" ? "Graduated" : "Archived"}
                            </Badge>
                          )}
                        </div>
                        <p className="text-[11px] text-muted-foreground">{s.email}</p>
                        <span className="text-[10px] text-muted-foreground font-medium">{s.track}</span>
                      </div>
                    </TableCell>

                    {/* School & Course */}
                    <TableCell className="py-3">
                      <div>
                        <p className="text-xs font-medium text-[#14213a] line-clamp-1">{s.school}</p>
                        <p className="text-[11px] text-muted-foreground line-clamp-1">{s.course}</p>
                      </div>
                    </TableCell>

                    {/* Year level */}
                    <TableCell className="py-3 text-center">
                      {(isHistoricalTerm ? Boolean(s.isGraduatedInTerm) : s.isGraduating) ? (
                        <Badge className="bg-emerald-100 text-emerald-800 border-none font-bold text-[10px] gap-1">
                          <GraduationCap className="size-3" />
                          <span>{formatYearLevelLabel(s.yearLevel)}</span>
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="text-[10px] font-semibold border-line text-muted-foreground"
                        >
                          {formatYearLevelLabel(s.yearLevel)}
                        </Badge>
                      )}
                    </TableCell>

                    {/* Enrollment Status */}
                    <TableCell className="py-3 text-center">
                      {s.enrollmentStatus === "ENROLLED" ? (
                        <Badge className="bg-[#ddeee3] text-[#0a4f42] border-none font-bold text-[10px] gap-1">
                          <CheckCircle2 className="size-3" />
                          <span>Enrolled</span>
                        </Badge>
                      ) : (
                        <Badge className="bg-amber-100 text-amber-800 border-none font-bold text-[10px] gap-1">
                          <Clock className="size-3" />
                          <span>{isHistoricalTerm ? "No Record" : "Not Enrolled"}</span>
                        </Badge>
                      )}
                    </TableCell>

                    {/* Grade Report Status */}
                    <TableCell className="py-3 text-center">
                      {s.gradeStatus === "SUBMITTED" ? (
                        <div className="inline-flex flex-col items-center">
                          <Badge className="bg-[#ddeee3] text-[#0a4f42] border-none font-bold text-[10px] gap-1">
                            <CheckCircle2 className="size-3" />
                            <span>Submitted</span>
                          </Badge>
                          {s.gwa > 0 && (
                            <span className="text-[10px] text-muted-foreground mt-0.5 font-semibold">
                              GWA: {s.gwa.toFixed(2)}
                            </span>
                          )}
                          {s.standing === "AT_RISK" && (
                            <span className="text-[10px] font-semibold text-rose-700 mt-0.5">
                              {s.isArchived && s.archiveReason === "FAILED_SECOND_CHANCE"
                                ? "Disqualified"
                                : "Below Threshold"}
                            </span>
                          )}
                          {s.standing === "PROBATION" && (
                            <span className="text-[10px] font-semibold text-amber-700 mt-0.5">On Probation</span>
                          )}
                        </div>
                      ) : (
                        <Badge className="bg-rose-100 text-rose-800 border-none font-bold text-[10px] gap-1">
                          <AlertCircle className="size-3" />
                          <span>{isHistoricalTerm ? "No Record" : "Unsubmitted"}</span>
                        </Badge>
                      )}
                    </TableCell>

                    {/* Disbursement Status */}
                    <TableCell className="pr-5 py-3 text-right">
                      {s.disbursementStatus === "DISBURSED" ? (
                        <div>
                          <Badge className="bg-[#ddeee3] text-[#0a4f42] border-none font-bold text-[10px] gap-1">
                            <CheckCircle2 className="size-3" />
                            <span>Disbursed</span>
                          </Badge>
                          <p className="text-[11px] font-bold text-[#0a4f42] mt-0.5">{formatPhp(s.disbursedAmount)}</p>
                        </div>
                      ) : s.disbursementStatus === "PENDING" ? (
                        <div>
                          <Badge className="bg-amber-100 text-amber-800 border-none font-bold text-[10px] gap-1">
                            <Clock className="size-3" />
                            <span>Pending</span>
                          </Badge>
                          <p className="text-[11px] font-semibold text-amber-700 mt-0.5">
                            {formatPhp(s.assessmentAmount)}
                          </p>
                        </div>
                      ) : (
                        <div>
                          <Badge variant="outline" className="border-line text-muted-foreground text-[10px]">
                            Not Applied
                          </Badge>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {filteredScholars.length > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-5 py-3.5 border-t border-line/60 bg-[#FAF8F5]/40 text-xs text-muted-foreground">
            <span>
              Showing {(currentPage - 1) * PAGE_SIZE + 1} to{" "}
              {Math.min(currentPage * PAGE_SIZE, filteredScholars.length)} of {filteredScholars.length} scholars
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-8 rounded-lg px-2.5 text-xs"
              >
                Previous
              </Button>
              <span className="px-2 font-medium text-[#14213a]">
                Page {currentPage} of {totalPages}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="h-8 rounded-lg px-2.5 text-xs"
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
