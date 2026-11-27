"use client";

import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ChevronRight,
  FileSpreadsheet,
  GraduationCap,
  Sparkles,
  UserCheck,
  UserX,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import type { AcademicAspectData } from "@/lib/api/analytics";
import type { AnalyticsDrilldownSelection } from "./AnalyticsDrilldownDrawer";

interface AcademicAnalyticsCardProps {
  data: AcademicAspectData;
  narrative?: string;
  termLabel: string;
  globalThreshold: number;
  isHistoricalTerm?: boolean;
  graduationClassYear?: number | null;
  onExplain: (chartType: string, title: string, metrics: Record<string, unknown>) => void;
  onSelectMetric?: (selection: AnalyticsDrilldownSelection) => void;
}

export function AcademicAnalyticsCard({
  data,
  narrative,
  termLabel,
  globalThreshold,
  isHistoricalTerm = false,
  graduationClassYear = null,
  onExplain,
  onSelectMetric,
}: AcademicAnalyticsCardProps) {
  const graduatedCount = data.graduatedCount ?? data.graduatingCount;
  const graduatedPercent = data.graduatedPercent ?? data.graduatingPercent;
  const nonGraduatedCount = Math.max(0, data.totalScholarsCount - graduatedCount);
  const nonGraduatedPercent =
    data.totalScholarsCount > 0 ? Number(((nonGraduatedCount / data.totalScholarsCount) * 100).toFixed(1)) : 0;

  const handleExplain = () => {
    onExplain("ACADEMIC_COMPLIANCE_SUMMARY", "Academic & Retention Compliance Overview", {
      unsubmittedGradesPercent: data.unsubmittedGradesPercent,
      unsubmittedGradesCount: data.unsubmittedGradesCount,
      submittedGradesPercent: data.submittedGradesPercent,
      submittedGradesCount: data.submittedGradesCount,
      notEnrolledPercent: data.notEnrolledPercent,
      notEnrolledCount: data.notEnrolledCount,
      enrolledPercent: data.enrolledPercent,
      enrolledCount: data.enrolledCount,
      graduatingPercent: data.graduatingPercent,
      graduatingCount: data.graduatingCount,
      graduatedPercent,
      graduatedCount,
      isHistoricalTerm,
      graduationClassYear,
      totalScholarsCount: data.totalScholarsCount,
      standing: data.standingBreakdown,
      yearLevels: data.yearLevelBreakdown,
      termLabel,
    });
  };

  return (
    <Card className="rounded-2xl border-line/80 bg-white shadow-2xs hover:shadow-xs transition-all overflow-hidden">
      {/* Header */}
      <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between p-5 pb-3 border-b border-line/50 gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex size-8.5 items-center justify-center rounded-xl bg-[#14213a]/10 text-[#14213a]">
            <GraduationCap className="size-4" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-bold text-[#14213a]">Academic Aspect: Scholar Compliance & Standing</h2>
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
              {isHistoricalTerm
                ? "Recorded grade submissions, term enrollment & graduate outcomes"
                : "Grade submissions, active term enrollment & graduating cohort metrics"}
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          title="Explain with AI"
          onClick={handleExplain}
          className="h-8 gap-1.5 rounded-lg border-[#14213a]/30 bg-[#14213a]/5 text-xs font-semibold text-[#14213a] hover:bg-[#14213a]/10"
        >
          <Sparkles className="size-3.5" />
          <span>Explain</span>
        </Button>
      </CardHeader>

      <CardContent className="p-5 space-y-5">
        {/* The 3 Core Academic Metric Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* 1. Unsubmitted / Missing Grades */}
          <button
            type="button"
            onClick={() => onSelectMetric?.({ kind: "UNSUBMITTED_GRADES" })}
            className="group text-left w-full rounded-xl border border-line/70 bg-[#FAF8F5]/80 p-4 space-y-3 relative overflow-hidden cursor-pointer transition-all hover:border-rose-400/70 hover:bg-white hover:shadow-sm hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/40"
          >
            <div className="absolute top-0 left-0 h-1 w-full bg-rose-500" />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="size-4 text-rose-600" />
                <span className="text-xs font-bold text-[#14213a]">
                  {isHistoricalTerm ? "Missing Grade Records" : "Unsubmitted Grades"}
                </span>
              </div>
              <Badge className="rounded-full bg-rose-100 text-rose-800 border-none text-[10px] font-bold">
                {data.unsubmittedGradesCount} {isHistoricalTerm ? "Unrecorded" : "Pending"}
              </Badge>
            </div>

            <div className="flex items-baseline justify-between">
              <span className="text-3xl font-black text-rose-700 tracking-tight">{data.unsubmittedGradesPercent}%</span>
              <span className="text-xs font-semibold text-muted-foreground">
                {data.unsubmittedGradesCount} of {data.totalScholarsCount} Scholars
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="h-2 w-full rounded-full bg-white border border-line/60 overflow-hidden">
                <div
                  className="h-full rounded-full bg-rose-500 transition-all"
                  style={{ width: `${Math.min(100, data.unsubmittedGradesPercent)}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                <span>
                  {data.submittedGradesPercent}% Submitted ({data.submittedGradesCount})
                </span>
                <span className="inline-flex items-center gap-0.5 font-semibold text-rose-700 opacity-80 group-hover:opacity-100">
                  View list
                  <ChevronRight className="size-3 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </div>
          </button>

          {/* 2. Not Enrolled Yet / No Enrollment Record */}
          <button
            type="button"
            onClick={() => onSelectMetric?.({ kind: "NOT_ENROLLED" })}
            className="group text-left w-full rounded-xl border border-line/70 bg-[#FAF8F5]/80 p-4 space-y-3 relative overflow-hidden cursor-pointer transition-all hover:border-amber-400/70 hover:bg-white hover:shadow-sm hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/40"
          >
            <div className="absolute top-0 left-0 h-1 w-full bg-amber-500" />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserX className="size-4 text-amber-600" />
                <span className="text-xs font-bold text-[#14213a]">
                  {isHistoricalTerm ? "No Enrollment Record" : "Not Enrolled Yet"}
                </span>
              </div>
              <Badge className="rounded-full bg-amber-100 text-amber-800 border-none text-[10px] font-bold">
                {data.notEnrolledCount} {isHistoricalTerm ? "No COR" : "Missing COR"}
              </Badge>
            </div>

            <div className="flex items-baseline justify-between">
              <span className="text-3xl font-black text-amber-700 tracking-tight">{data.notEnrolledPercent}%</span>
              <span className="text-xs font-semibold text-muted-foreground">
                {data.notEnrolledCount} of {data.totalScholarsCount} Scholars
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="h-2 w-full rounded-full bg-white border border-line/60 overflow-hidden">
                <div
                  className="h-full rounded-full bg-amber-500 transition-all"
                  style={{ width: `${Math.min(100, data.notEnrolledPercent)}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                <span>
                  {data.enrolledPercent}% Enrolled ({data.enrolledCount})
                </span>
                <span className="inline-flex items-center gap-0.5 font-semibold text-amber-700 opacity-80 group-hover:opacity-100">
                  View list
                  <ChevronRight className="size-3 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </div>
          </button>

          {/* 3. Graduating / Graduated Scholars */}
          <button
            type="button"
            onClick={() => onSelectMetric?.({ kind: isHistoricalTerm ? "GRADUATED" : "GRADUATING" })}
            className="group text-left w-full rounded-xl border border-line/70 bg-[#FAF8F5]/80 p-4 space-y-3 relative overflow-hidden cursor-pointer transition-all hover:border-[#0a4f42]/50 hover:bg-white hover:shadow-sm hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a4f42]/40"
          >
            <div className="absolute top-0 left-0 h-1 w-full bg-[#0a4f42]" />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <GraduationCap className="size-4 text-[#0a4f42]" />
                <span className="text-xs font-bold text-[#14213a]">
                  {isHistoricalTerm ? "Graduated Scholars" : "Graduating Scholars"}
                </span>
              </div>
              <Badge className="rounded-full bg-[#ddeee3] text-[#0a4f42] border-none text-[10px] font-bold">
                {isHistoricalTerm
                  ? graduationClassYear
                    ? `Class of ${graduationClassYear}`
                    : "Graduated"
                  : "Senior Cohort"}
              </Badge>
            </div>

            <div className="flex items-baseline justify-between">
              <span className="text-3xl font-black text-[#0a4f42] tracking-tight">
                {isHistoricalTerm ? graduatedPercent : data.graduatingPercent}%
              </span>
              <span className="text-xs font-semibold text-muted-foreground">
                {isHistoricalTerm ? graduatedCount : data.graduatingCount} of {data.totalScholarsCount} Scholars
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="h-2 w-full rounded-full bg-white border border-line/60 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#0a4f42] transition-all"
                  style={{ width: `${Math.min(100, isHistoricalTerm ? graduatedPercent : data.graduatingPercent)}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                <span>
                  {isHistoricalTerm
                    ? `${nonGraduatedPercent}% Continuing / Other (${nonGraduatedCount})`
                    : `${data.undergradPercent}% Undergraduates (${data.undergradCount})`}
                </span>
                <span className="inline-flex items-center gap-0.5 font-semibold text-[#0a4f42] opacity-80 group-hover:opacity-100">
                  View list
                  <ChevronRight className="size-3 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </div>
          </button>
        </div>

        {/* 2 Suggested Metrics: Academic Standing & Year-Level Distribution */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Suggested Metric 1: Academic Retention & Standing */}
          <div className="rounded-xl border border-line/70 bg-white p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Award className="size-4 text-[#0a4f42]" />
                <span className="text-xs font-bold text-[#14213a]">Academic Standing & Retention</span>
              </div>
              <span className="text-[10px] text-muted-foreground">Retention mark: {globalThreshold}%</span>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1 text-center">
              {/* Good Standing */}
              <button
                type="button"
                onClick={() => onSelectMetric?.({ kind: "STANDING_GOOD" })}
                className="group p-2.5 rounded-lg border border-line/60 bg-[#FAF8F5]/60 space-y-1 cursor-pointer transition-all hover:border-[#0a4f42]/50 hover:bg-white hover:shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a4f42]/30"
              >
                <div className="flex items-center justify-center gap-1 text-[11px] font-bold text-[#0a4f42]">
                  <CheckCircle2 className="size-3.5" />
                  <span>Good Standing</span>
                </div>
                <p className="text-lg font-black text-[#0a4f42]">{data.standingBreakdown.goodStandingCount}</p>
                <p className="text-[10px] text-muted-foreground">
                  {data.standingBreakdown.goodStandingPercent}% meeting criteria
                </p>
              </button>

              {/* On Probation */}
              <button
                type="button"
                onClick={() => onSelectMetric?.({ kind: "STANDING_PROBATION" })}
                className="group p-2.5 rounded-lg border border-line/60 bg-[#FAF8F5]/60 space-y-1 cursor-pointer transition-all hover:border-amber-400/70 hover:bg-white hover:shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/30"
              >
                <div className="flex items-center justify-center gap-1 text-[11px] font-bold text-amber-700">
                  <AlertTriangle className="size-3.5" />
                  <span>On Watch</span>
                </div>
                <p className="text-lg font-black text-amber-700">{data.standingBreakdown.probationCount}</p>
                <p className="text-[10px] text-muted-foreground">
                  {data.standingBreakdown.probationPercent}% on probation
                </p>
              </button>

              {/* At Risk / Disqualified */}
              <button
                type="button"
                onClick={() => onSelectMetric?.({ kind: "STANDING_AT_RISK" })}
                className="group p-2.5 rounded-lg border border-line/60 bg-[#FAF8F5]/60 space-y-1 cursor-pointer transition-all hover:border-rose-400/70 hover:bg-white hover:shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/30"
              >
                <div className="flex items-center justify-center gap-1 text-[11px] font-bold text-rose-700">
                  <AlertTriangle className="size-3.5" />
                  <span>At Risk / Disqualified</span>
                </div>
                <p className="text-lg font-black text-rose-700">{data.standingBreakdown.flaggedCount}</p>
                <p className="text-[10px] text-muted-foreground">
                  {data.standingBreakdown.flaggedPercent}% below mark or disqualified
                </p>
              </button>
            </div>
          </div>

          {/* Suggested Metric 2: Academic Year-Level Distribution */}
          <div className="rounded-xl border border-line/70 bg-white p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserCheck className="size-4 text-[#14213a]" />
                <span className="text-xs font-bold text-[#14213a]">Year-Level Distribution</span>
              </div>
              <span className="text-[10px] text-muted-foreground">Total: {data.totalScholarsCount} Scholars</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 text-center">
              {data.yearLevelBreakdown.map((item) => {
                const isSeniorOrAdvanced = item.yearLevel >= 4 && item.count > 0;
                return (
                  <button
                    key={item.yearLevel}
                    type="button"
                    onClick={() =>
                      onSelectMetric?.({
                        kind: "YEAR_LEVEL",
                        yearLevel: item.yearLevel,
                        label: item.label,
                      })
                    }
                    className={`p-2 rounded-lg border space-y-0.5 cursor-pointer transition-all hover:shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a4f42]/30 ${
                      isSeniorOrAdvanced
                        ? "border-emerald-300 bg-emerald-50/50 hover:border-[#0a4f42]/60 hover:bg-emerald-50"
                        : "border-line/60 bg-[#FAF8F5]/60 hover:border-[#14213a]/40 hover:bg-white"
                    }`}
                  >
                    <p className="text-[10px] font-bold text-[#14213a] leading-tight truncate" title={item.label}>
                      {item.label}
                    </p>
                    <p className={`text-base font-black ${isSeniorOrAdvanced ? "text-[#0a4f42]" : "text-[#14213a]"}`}>
                      {item.count}
                    </p>
                    <p className="text-[10px] text-muted-foreground">{item.pct}%</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Descriptive Analytics Narrative (Capstone Feature) */}
        {narrative && (
          <div className="rounded-xl border border-blue-200/80 bg-blue-50/40 p-4 text-xs text-blue-950 space-y-1.5">
            <div className="flex items-center gap-1.5 font-bold text-[#14213a]">
              <Sparkles className="size-3.5 text-blue-700" />
              <span>Descriptive Summary</span>
            </div>
            <p className="leading-relaxed text-slate-700">{narrative}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
