"use client";

import {
  AlertTriangle,
  ArrowUpRight,
  Award,
  CheckCircle2,
  Clock,
  DollarSign,
  Download,
  FileSpreadsheet,
  GraduationCap,
  Search,
  UserCheck,
  Users,
  UserX,
  X,
} from "lucide-react";
import Link from "next/link";
import { type ComponentType, useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import type { ScholarOperationalItem } from "@/lib/api/analytics";
import { formatYearLevelLabel } from "@/lib/validation";

export type AnalyticsDrilldownSelection =
  | { kind: "DISBURSED" }
  | { kind: "UNDISBURSED" }
  | { kind: "TOTAL_IMBURSEMENT" }
  | { kind: "DISBURSED_AMOUNT" }
  | { kind: "PENDING_IMBURSEMENT" }
  | { kind: "UNSUBMITTED_GRADES" }
  | { kind: "NOT_ENROLLED" }
  | { kind: "GRADUATING" }
  | { kind: "GRADUATED" }
  | { kind: "STANDING_GOOD" }
  | { kind: "STANDING_PROBATION" }
  | { kind: "STANDING_AT_RISK" }
  | { kind: "YEAR_LEVEL"; yearLevel: number; label: string };

interface AnalyticsDrilldownDrawerProps {
  selection: AnalyticsDrilldownSelection | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  scholars: ScholarOperationalItem[];
  termLabel: string;
  userRole: "COORDINATOR" | "GRANTOR";
  isHistoricalTerm?: boolean;
  graduationClassYear?: number | null;
}

type DrilldownMode = "financial" | "compliance" | "standing" | "year_level";

interface SelectionMeta {
  title: string;
  description: string;
  accentBar: string;
  iconBg: string;
  pillClass: string;
  mode: DrilldownMode;
  icon: ComponentType<{ className?: string }>;
}

function getSelectionMeta(
  selection: AnalyticsDrilldownSelection,
  isHistoricalTerm = false,
  graduationClassYear: number | null = null,
): SelectionMeta {
  switch (selection.kind) {
    case "DISBURSED":
      return {
        title: "Disbursed Scholars",
        description: isHistoricalTerm
          ? "Scholars who received their scholarship check or funds for this historical term."
          : "Scholars who have officially received their scholarship check or funds.",
        accentBar: "bg-[#0a4f42]",
        iconBg: "bg-[#0a4f42]/10 text-[#0a4f42]",
        pillClass: "bg-[#ddeee3] text-[#0a4f42]",
        mode: "financial",
        icon: CheckCircle2,
      };
    case "UNDISBURSED":
      return {
        title: "Undisbursed Scholars",
        description: isHistoricalTerm
          ? "Scholars with no recorded disbursement for this historical term."
          : "Scholars pending authorization, check release, or Statement of Account submission.",
        accentBar: "bg-amber-500",
        iconBg: "bg-amber-100 text-amber-700",
        pillClass: "bg-amber-100 text-amber-800",
        mode: "financial",
        icon: Clock,
      };
    case "TOTAL_IMBURSEMENT":
      return {
        title: isHistoricalTerm ? "Total Assessed Breakdown" : "Total to Imburse Breakdown",
        description: "Scholars with recorded tuition assessments or disbursement allocations for this term.",
        accentBar: "bg-[#14213a]",
        iconBg: "bg-[#14213a]/10 text-[#14213a]",
        pillClass: "bg-slate-200/80 text-[#14213a]",
        mode: "financial",
        icon: DollarSign,
      };
    case "DISBURSED_AMOUNT":
      return {
        title: isHistoricalTerm ? "Total Disbursed Breakdown" : "Disbursed to Date Breakdown",
        description: "Scholars whose tuition disbursements have already been released or claimed.",
        accentBar: "bg-[#0a4f42]",
        iconBg: "bg-[#0a4f42]/10 text-[#0a4f42]",
        pillClass: "bg-[#ddeee3] text-[#0a4f42]",
        mode: "financial",
        icon: CheckCircle2,
      };
    case "PENDING_IMBURSEMENT":
      return {
        title: isHistoricalTerm ? "Undisbursed Balance Breakdown" : "Pending Imbursement Breakdown",
        description: isHistoricalTerm
          ? "Scholars with remaining unrecorded or undisbursed tuition balances for this term."
          : "Scholars with remaining tuition balances awaiting check authorization or release.",
        accentBar: "bg-amber-500",
        iconBg: "bg-amber-100 text-amber-700",
        pillClass: "bg-amber-100 text-amber-800",
        mode: "financial",
        icon: Clock,
      };
    case "UNSUBMITTED_GRADES":
      return {
        title: isHistoricalTerm ? "Missing Grade Records" : "Unsubmitted Grades",
        description: isHistoricalTerm
          ? "Scholars without a recorded Certified Copy of Grades for this historical term."
          : "Scholars who have not yet submitted their Certified Copy of Grades for this term.",
        accentBar: "bg-rose-500",
        iconBg: "bg-rose-100 text-rose-700",
        pillClass: "bg-rose-100 text-rose-800",
        mode: "compliance",
        icon: FileSpreadsheet,
      };
    case "NOT_ENROLLED":
      return {
        title: isHistoricalTerm ? "No Enrollment Record" : "Not Enrolled Yet",
        description: isHistoricalTerm
          ? "Scholars with no recorded term enrollment or COR for this historical term."
          : "Scholars who have not submitted an active term enrollment or COR.",
        accentBar: "bg-amber-500",
        iconBg: "bg-amber-100 text-amber-700",
        pillClass: "bg-amber-100 text-amber-800",
        mode: "compliance",
        icon: UserX,
      };
    case "GRADUATING":
      return {
        title: "Graduating Scholars",
        description: "Senior-cohort scholars in their 4th year or above for the selected term.",
        accentBar: "bg-[#0a4f42]",
        iconBg: "bg-[#0a4f42]/10 text-[#0a4f42]",
        pillClass: "bg-[#ddeee3] text-[#0a4f42]",
        mode: "compliance",
        icon: GraduationCap,
      };
    case "GRADUATED":
      return {
        title: "Graduated Scholars",
        description: graduationClassYear
          ? `Verified graduates from the Class of ${graduationClassYear} cohort.`
          : "Verified scholars who graduated in the selected term.",
        accentBar: "bg-[#0a4f42]",
        iconBg: "bg-emerald-100 text-[#0a4f42]",
        pillClass: "bg-emerald-100 text-emerald-800",
        mode: "compliance",
        icon: GraduationCap,
      };
    case "STANDING_GOOD":
      return {
        title: "Good Standing Scholars",
        description: "Scholars meeting the scholarship academic retention requirement.",
        accentBar: "bg-[#0a4f42]",
        iconBg: "bg-[#0a4f42]/10 text-[#0a4f42]",
        pillClass: "bg-[#ddeee3] text-[#0a4f42]",
        mode: "standing",
        icon: Award,
      };
    case "STANDING_PROBATION":
      return {
        title: "On Watch / Probation",
        description: "Scholars currently under 1-semester academic probation following a granted appeal.",
        accentBar: "bg-amber-500",
        iconBg: "bg-amber-100 text-amber-700",
        pillClass: "bg-amber-100 text-amber-800",
        mode: "standing",
        icon: AlertTriangle,
      };
    case "STANDING_AT_RISK":
      return {
        title: "At Risk / Disqualified",
        description: "Scholars below the retention mark or flagged with discontinued academic standing.",
        accentBar: "bg-rose-500",
        iconBg: "bg-rose-100 text-rose-700",
        pillClass: "bg-rose-100 text-rose-800",
        mode: "standing",
        icon: AlertTriangle,
      };
    case "YEAR_LEVEL":
      return {
        title: `${selection.label} Scholars`,
        description: isHistoricalTerm
          ? `Recorded cohort scholars classified under ${selection.label} for this term.`
          : `Active cohort scholars classified under ${selection.label} for this term.`,
        accentBar: selection.yearLevel >= 4 ? "bg-[#0a4f42]" : "bg-[#14213a]",
        iconBg: selection.yearLevel >= 4 ? "bg-[#0a4f42]/10 text-[#0a4f42]" : "bg-[#14213a]/10 text-[#14213a]",
        pillClass: selection.yearLevel >= 4 ? "bg-[#ddeee3] text-[#0a4f42]" : "bg-slate-200/80 text-[#14213a]",
        mode: "year_level",
        icon: UserCheck,
      };
  }
}

function matchesSelection(scholar: ScholarOperationalItem, selection: AnalyticsDrilldownSelection): boolean {
  switch (selection.kind) {
    case "DISBURSED":
      return scholar.disbursementStatus === "DISBURSED";
    case "UNDISBURSED":
      return scholar.disbursementStatus !== "DISBURSED";
    case "TOTAL_IMBURSEMENT":
      return scholar.assessmentAmount > 0;
    case "DISBURSED_AMOUNT":
      return scholar.disbursedAmount > 0;
    case "PENDING_IMBURSEMENT":
      return scholar.disbursementStatus !== "DISBURSED" && scholar.assessmentAmount > 0;
    case "UNSUBMITTED_GRADES":
      return scholar.gradeStatus === "UNSUBMITTED";
    case "NOT_ENROLLED":
      return scholar.enrollmentStatus === "NOT_ENROLLED";
    case "GRADUATING":
      return Boolean(scholar.isGraduating);
    case "GRADUATED":
      return Boolean(scholar.isGraduatedInTerm ?? scholar.archiveReason === "GRADUATED");
    case "STANDING_GOOD":
      return scholar.standing === "GOOD";
    case "STANDING_PROBATION":
      return scholar.standing === "PROBATION";
    case "STANDING_AT_RISK":
      return scholar.standing === "AT_RISK";
    case "YEAR_LEVEL":
      return Math.min(6, Math.max(1, Math.trunc(scholar.yearLevel))) === selection.yearLevel;
  }
}

function sortMatchedScholars(
  list: ScholarOperationalItem[],
  selection: AnalyticsDrilldownSelection,
): ScholarOperationalItem[] {
  const copy = [...list];
  switch (selection.kind) {
    case "DISBURSED":
    case "DISBURSED_AMOUNT":
      return copy.sort((a, b) => b.disbursedAmount - a.disbursedAmount || a.name.localeCompare(b.name));
    case "UNDISBURSED":
    case "TOTAL_IMBURSEMENT":
    case "PENDING_IMBURSEMENT":
      return copy.sort((a, b) => b.assessmentAmount - a.assessmentAmount || a.name.localeCompare(b.name));
    case "STANDING_PROBATION":
    case "STANDING_AT_RISK":
      return copy.sort((a, b) => {
        const aHas = a.gwa > 0;
        const bHas = b.gwa > 0;
        if (aHas && bHas) return a.gwa - b.gwa || a.name.localeCompare(b.name);
        if (aHas !== bHas) return aHas ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
    case "STANDING_GOOD":
      return copy.sort((a, b) => b.gwa - a.gwa || a.name.localeCompare(b.name));
    default:
      return copy.sort((a, b) => a.name.localeCompare(b.name));
  }
}

function formatPhp(val: number): string {
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    maximumFractionDigits: 0,
  }).format(val || 0);
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? "");
  return `"${str.replace(/"/g, '""')}"`;
}

function renderStandingBadge(standing: ScholarOperationalItem["standing"]) {
  if (standing === "GOOD") {
    return (
      <Badge className="rounded-full bg-[#ddeee3] text-[#0a4f42] border-none text-[10px] font-semibold">
        Good Standing
      </Badge>
    );
  }
  if (standing === "PROBATION") {
    return (
      <Badge className="rounded-full bg-amber-100 text-amber-800 border-none text-[10px] font-semibold">On Watch</Badge>
    );
  }
  return (
    <Badge className="rounded-full bg-rose-100 text-rose-800 border-none text-[10px] font-semibold">At Risk</Badge>
  );
}

function renderDisbursementBadge(status: ScholarOperationalItem["disbursementStatus"]) {
  if (status === "DISBURSED") {
    return (
      <Badge className="rounded-full bg-[#ddeee3] text-[#0a4f42] border-none text-[10px] font-semibold">
        Disbursed
      </Badge>
    );
  }
  if (status === "PENDING") {
    return (
      <Badge className="rounded-full bg-amber-100 text-amber-800 border-none text-[10px] font-semibold">Pending</Badge>
    );
  }
  return (
    <Badge className="rounded-full bg-slate-100 text-slate-600 border-none text-[10px] font-semibold">
      Not Applied
    </Badge>
  );
}

function DrilldownBody({
  selection,
  scholars,
  termLabel,
  userRole,
  searchQuery,
  setSearchQuery,
  isHistoricalTerm = false,
  graduationClassYear = null,
  isMobileSheet = false,
}: {
  selection: AnalyticsDrilldownSelection;
  scholars: ScholarOperationalItem[];
  termLabel: string;
  userRole: "COORDINATOR" | "GRANTOR";
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  isHistoricalTerm?: boolean;
  graduationClassYear?: number | null;
  isMobileSheet?: boolean;
}) {
  const meta = getSelectionMeta(selection, isHistoricalTerm, graduationClassYear);
  const Icon = meta.icon;

  const matchedScholars = useMemo(() => {
    return sortMatchedScholars(
      scholars.filter((s) => matchesSelection(s, selection)),
      selection,
    );
  }, [scholars, selection]);

  const filteredScholars = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return matchedScholars;
    return matchedScholars.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.school.toLowerCase().includes(q) ||
        s.course.toLowerCase().includes(q) ||
        s.track.toLowerCase().includes(q),
    );
  }, [matchedScholars, searchQuery]);

  const cohortPct = scholars.length > 0 ? Number(((matchedScholars.length / scholars.length) * 100).toFixed(1)) : 0;

  const financialSubtotal = useMemo(() => {
    if (meta.mode !== "financial") return 0;
    const useDisbursed = selection.kind === "DISBURSED" || selection.kind === "DISBURSED_AMOUNT";
    return matchedScholars.reduce((sum, s) => sum + (useDisbursed ? s.disbursedAmount : s.assessmentAmount), 0);
  }, [meta.mode, selection.kind, matchedScholars]);

  const standingAvgGwa = useMemo(() => {
    if (meta.mode !== "standing") return null;
    const graded = matchedScholars.filter((s) => s.gwa > 0);
    if (graded.length === 0) return null;
    const sum = graded.reduce((acc, s) => acc + s.gwa, 0);
    return (sum / graded.length).toFixed(2);
  }, [meta.mode, matchedScholars]);

  const handleExportCsv = () => {
    if (filteredScholars.length === 0) return;

    const headers = [
      "Scholar Name",
      "Email",
      "Institution",
      "Degree Program",
      "Track",
      "Year Level",
      isHistoricalTerm ? "Graduated" : "Graduating",
      "Enrollment Status",
      "Grade Status",
      "GWA",
      "Standing",
      "Disbursement Status",
      "Disbursed Amount",
      "Assessment Amount",
    ];
    const rows = [
      [meta.title, termLabel].map(escapeCsvCell).join(","),
      headers.map(escapeCsvCell).join(","),
      ...filteredScholars.map((s) =>
        [
          s.name,
          s.email,
          s.school,
          s.course,
          s.track,
          formatYearLevelLabel(s.yearLevel),
          (isHistoricalTerm ? Boolean(s.isGraduatedInTerm ?? s.archiveReason === "GRADUATED") : s.isGraduating)
            ? "YES"
            : "NO",
          s.enrollmentStatus,
          s.gradeStatus,
          s.gwa > 0 ? s.gwa.toFixed(2) : "N/A",
          s.standing,
          s.disbursementStatus,
          s.disbursedAmount,
          s.assessmentAmount,
        ]
          .map(escapeCsvCell)
          .join(","),
      ),
    ];

    const slug = meta.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "");
    const csvString = rows.join("\n");
    const blob = new Blob([csvString], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `ViaScholar_${slug}_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const TitleComponent = isMobileSheet ? DrawerTitle : SheetTitle;
  const DescriptionComponent = isMobileSheet ? DrawerDescription : SheetDescription;
  const monitorBasePath = userRole === "GRANTOR" ? "/grantMonitor" : "/CoordinatorMonitor";

  return (
    <div className="flex flex-1 min-h-0 flex-col relative">
      <div className={`h-1 w-full shrink-0 ${meta.accentBar}`} />

      {/* Header */}
      <div className="border-b border-line/70 bg-white px-5 pt-4 pb-4 pr-12 space-y-3 shrink-0">
        <div className="flex items-start gap-3">
          <div className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${meta.iconBg}`}>
            <Icon className="size-4.5" />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <TitleComponent className="text-base font-bold text-[#14213a] leading-tight">{meta.title}</TitleComponent>
              <Badge variant="outline" className="text-[10px] bg-[#FAF8F5] text-muted-foreground border-line">
                {termLabel}
              </Badge>
            </div>
            <DescriptionComponent className="text-xs text-muted-foreground leading-relaxed">
              {meta.description}
            </DescriptionComponent>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="flex items-center justify-between gap-2 flex-wrap rounded-xl border border-line/70 bg-[#FAF8F5] px-3.5 py-2 text-xs">
          <div className="flex items-center gap-2">
            <Users className="size-3.5 text-muted-foreground" />
            <span className="font-bold text-[#14213a]">
              {matchedScholars.length} of {scholars.length} scholars
            </span>
            <Badge className={`rounded-full border-none text-[10px] font-bold ${meta.pillClass}`}>{cohortPct}%</Badge>
          </div>

          {meta.mode === "financial" && (
            <div className="text-xs font-bold text-[#14213a] tabular-nums">
              {selection.kind === "DISBURSED" || selection.kind === "DISBURSED_AMOUNT"
                ? "Disbursed Total: "
                : "Total Amount: "}
              <span
                className={
                  selection.kind === "DISBURSED" || selection.kind === "DISBURSED_AMOUNT"
                    ? "text-[#0a4f42]"
                    : "text-amber-700"
                }
              >
                {formatPhp(financialSubtotal)}
              </span>
            </div>
          )}

          {meta.mode === "standing" && (
            <div className="text-xs font-semibold text-muted-foreground tabular-nums">
              Avg GWA: <span className="font-bold text-[#14213a]">{standingAvgGwa ?? "—"}</span>
            </div>
          )}
        </div>

        {/* Search & Export Toolbar */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 size-3.5 text-muted-foreground" />
            <input
              type="text"
              placeholder="Filter by scholar, school, or course..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-8.5 w-full rounded-xl border border-line bg-[#FAF8F5] pl-8 pr-7 text-xs text-[#14213a] outline-none focus:border-[#0a4f42] focus:bg-white"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-[#14213a]"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={filteredScholars.length === 0}
            onClick={handleExportCsv}
            className="h-8.5 shrink-0 gap-1.5 rounded-xl border-line bg-white px-3 text-xs font-semibold text-[#14213a] hover:bg-[#FAF8F5]"
          >
            <Download className="size-3.5 text-[#0a4f42]" />
            <span>Export List</span>
          </Button>
        </div>
      </div>

      {/* Scholar List */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-2.5">
        {filteredScholars.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line bg-white p-8 text-center space-y-2">
            <p className="text-sm font-bold text-[#14213a]">No scholars in this view</p>
            <p className="text-xs text-muted-foreground">
              {searchQuery.trim()
                ? `No records matched "${searchQuery.trim()}".`
                : "There are currently 0 scholars counted under this metric for the selected term."}
            </p>
            {searchQuery.trim() && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSearchQuery("")}
                className="mt-1 h-8 rounded-xl text-xs"
              >
                Clear search
              </Button>
            )}
          </div>
        ) : (
          filteredScholars.map((s) => (
            <div
              key={s.id}
              className="rounded-xl border border-line/80 bg-white p-3.5 shadow-2xs hover:border-[#0a4f42]/35 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-[#14213a] truncate">{s.name}</span>
                  <span className="text-[10px] font-semibold text-muted-foreground bg-[#FAF8F5] border border-line/70 rounded-full px-2 py-0.5">
                    {formatYearLevelLabel(s.yearLevel)}
                  </span>
                  {s.isArchived && (
                    <Badge
                      className={`rounded-full border-none text-[10px] font-semibold ${
                        s.archiveReason === "GRADUATED"
                          ? "bg-emerald-100 text-emerald-800"
                          : s.archiveReason === "FAILED_SECOND_CHANCE" || s.archiveReason === "TERMINATED"
                            ? "bg-rose-100 text-rose-800"
                            : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {s.archiveReason === "GRADUATED"
                        ? "Graduated"
                        : s.archiveReason === "FAILED_SECOND_CHANCE" || s.archiveReason === "TERMINATED"
                          ? "Disqualified"
                          : "Archived"}
                    </Badge>
                  )}
                </div>
                <p className="text-[11px] text-muted-foreground truncate">
                  {s.school} · {s.course}
                </p>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 border-t sm:border-t-0 border-line/50 pt-2 sm:pt-0">
                {meta.mode === "financial" && (
                  <div className="flex items-center gap-2.5">
                    <div className="text-left sm:text-right">
                      <p className="text-xs font-bold text-[#14213a] tabular-nums">
                        {selection.kind === "DISBURSED" || selection.kind === "DISBURSED_AMOUNT"
                          ? formatPhp(s.disbursedAmount)
                          : formatPhp(s.assessmentAmount)}
                      </p>
                      <p className="text-[10px] text-muted-foreground tabular-nums">
                        {selection.kind === "DISBURSED" || selection.kind === "DISBURSED_AMOUNT"
                          ? `Assessed: ${formatPhp(s.assessmentAmount)}`
                          : `Disbursed: ${formatPhp(s.disbursedAmount)}`}
                      </p>
                    </div>
                    {renderDisbursementBadge(s.disbursementStatus)}
                  </div>
                )}

                {meta.mode === "compliance" && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <Badge
                      className={`rounded-full border-none text-[10px] font-semibold ${
                        s.enrollmentStatus === "ENROLLED"
                          ? "bg-[#ddeee3] text-[#0a4f42]"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {s.enrollmentStatus === "ENROLLED" ? "Enrolled" : isHistoricalTerm ? "No COR" : "Missing COR"}
                    </Badge>
                    <Badge
                      className={`rounded-full border-none text-[10px] font-semibold ${
                        s.gradeStatus === "SUBMITTED" ? "bg-[#ddeee3] text-[#0a4f42]" : "bg-rose-100 text-rose-800"
                      }`}
                    >
                      {s.gradeStatus === "SUBMITTED"
                        ? "Grades Submitted"
                        : isHistoricalTerm
                          ? "No Record"
                          : "Grades Pending"}
                    </Badge>
                    {s.isGraduatedInTerm ? (
                      <Badge className="rounded-full bg-emerald-100 text-emerald-800 border-none text-[10px] font-semibold">
                        Graduated
                      </Badge>
                    ) : (
                      s.isGraduating &&
                      !isHistoricalTerm && (
                        <Badge className="rounded-full bg-[#14213a]/10 text-[#14213a] border-none text-[10px] font-semibold">
                          Graduating
                        </Badge>
                      )
                    )}
                  </div>
                )}

                {meta.mode === "standing" && (
                  <div className="flex items-center gap-2.5">
                    <div className="text-left sm:text-right">
                      <p className="text-xs font-black text-[#14213a] tabular-nums">
                        {s.gwa > 0 ? s.gwa.toFixed(2) : "—"}
                      </p>
                      <p className="text-[10px] text-muted-foreground">GWA</p>
                    </div>
                    {renderStandingBadge(s.standing)}
                  </div>
                )}

                {meta.mode === "year_level" && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {renderStandingBadge(s.standing)}
                    <Badge
                      className={`rounded-full border-none text-[10px] font-semibold ${
                        s.enrollmentStatus === "ENROLLED"
                          ? "bg-[#ddeee3] text-[#0a4f42]"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {s.enrollmentStatus === "ENROLLED" ? "Enrolled" : "Not Enrolled"}
                    </Badge>
                    <span className="text-[11px] font-bold text-[#14213a] tabular-nums pl-1">
                      {s.gwa > 0 ? `GWA ${s.gwa.toFixed(2)}` : "No GWA"}
                    </span>
                  </div>
                )}

                <Link
                  href={`${monitorBasePath}/${s.id}`}
                  className="inline-flex items-center gap-1 rounded-lg border border-line bg-[#FAF8F5] px-2.5 py-1 text-[11px] font-semibold text-[#14213a] hover:border-[#0a4f42] hover:text-[#0a4f42] transition-colors"
                >
                  <span>View</span>
                  <ArrowUpRight className="size-3" />
                </Link>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function AnalyticsDrilldownDrawer({
  selection,
  open,
  onOpenChange,
  scholars,
  termLabel,
  userRole,
  isHistoricalTerm = false,
  graduationClassYear = null,
}: AnalyticsDrilldownDrawerProps) {
  const isMobile = useIsMobile();
  const [cachedSelection, setCachedSelection] = useState<AnalyticsDrilldownSelection | null>(selection);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (selection) {
      setCachedSelection(selection);
      setSearchQuery("");
    }
  }, [selection]);

  useEffect(() => {
    if (!open) {
      setSearchQuery("");
    }
  }, [open]);

  const activeSelection = selection ?? cachedSelection;
  if (!activeSelection) return null;

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent className="max-h-[88vh] flex flex-col bg-[#FAF8F5] p-0 overflow-hidden">
          <DrilldownBody
            selection={activeSelection}
            scholars={scholars}
            termLabel={termLabel}
            userRole={userRole}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            isHistoricalTerm={isHistoricalTerm}
            graduationClassYear={graduationClassYear}
            isMobileSheet={true}
          />
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-xl md:max-w-2xl data-[side=right]:sm:max-w-xl data-[side=right]:md:max-w-2xl p-0 flex flex-col bg-[#FAF8F5] gap-0"
      >
        <DrilldownBody
          selection={activeSelection}
          scholars={scholars}
          termLabel={termLabel}
          userRole={userRole}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          isHistoricalTerm={isHistoricalTerm}
          graduationClassYear={graduationClassYear}
        />
      </SheetContent>
    </Sheet>
  );
}
