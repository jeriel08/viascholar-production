"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AcademicAnalyticsCard } from "@/components/analytics/AcademicAnalyticsCard";
import { AiChartExplanationModal } from "@/components/analytics/AiChartExplanationModal";
import {
  AnalyticsDrilldownDrawer,
  type AnalyticsDrilldownSelection,
} from "@/components/analytics/AnalyticsDrilldownDrawer";
import { AnalyticsSkeleton } from "@/components/analytics/AnalyticsSkeleton";
import { ExportAnalyticsButton } from "@/components/analytics/ExportAnalyticsButton";
import { FinancialAnalyticsCard } from "@/components/analytics/FinancialAnalyticsCard";
import { ScholarStatusRosterTable } from "@/components/analytics/ScholarStatusRosterTable";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useSocketEvent } from "@/contexts/SocketContext";
import {
  type AiExplanationResponse,
  type AnalyticsSummaryResponse,
  explainAnalyticsChart,
  getAnalyticsSummary,
} from "@/lib/api/analytics";

export default function CoordinatorAnalyticsPage() {
  const [data, setData] = useState<AnalyticsSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Term & School Year Filter State (Sourced dynamically from the database)
  const [selectedSemester, setSelectedSemester] = useState<string>("");
  const [selectedAcademicYear, setSelectedAcademicYear] = useState<string>("");

  // AI Explanation Modal State
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiTitle, setAiTitle] = useState("");
  const [aiCategory, setAiCategory] = useState<string | undefined>(undefined);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiExplanation, setAiExplanation] = useState<AiExplanationResponse | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  // Drill-down Drawer State
  const [drilldown, setDrilldown] = useState<AnalyticsDrilldownSelection | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const handleSelectMetric = (selection: AnalyticsDrilldownSelection) => {
    setDrilldown(selection);
    setDrawerOpen(true);
  };

  const fetchAnalytics = useCallback(async (sem?: string, ay?: string, silent = false) => {
    if (!silent) {
      setLoading(true);
    }
    try {
      setError(null);
      const res = await getAnalyticsSummary({
        semester: sem || undefined,
        academicYear: ay || undefined,
      });
      setData(res);

      // Auto-initialize filters strictly from database records returned
      if (res.filterOptions) {
        if (!sem || !res.filterOptions.availableSemesters.includes(sem)) {
          setSelectedSemester(res.filterOptions.selectedSemester);
        }
        if (!ay || !res.filterOptions.availableAcademicYears.includes(ay)) {
          setSelectedAcademicYear(res.filterOptions.selectedAcademicYear);
        }
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "Failed to load analytics data.";
      setError(errMsg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  // Real-Time Socket Event Handlers (Automatic sync when records update)
  useSocketEvent("disbursement:created", () => fetchAnalytics(selectedSemester, selectedAcademicYear, true));
  useSocketEvent("disbursement:updated", () => fetchAnalytics(selectedSemester, selectedAcademicYear, true));
  useSocketEvent("disbursement:authorized", () => fetchAnalytics(selectedSemester, selectedAcademicYear, true));
  useSocketEvent("disbursement:or_submitted", () => fetchAnalytics(selectedSemester, selectedAcademicYear, true));
  useSocketEvent("enrollment:approved", () => fetchAnalytics(selectedSemester, selectedAcademicYear, true));
  useSocketEvent("enrollment:submitted_for_review", () => fetchAnalytics(selectedSemester, selectedAcademicYear, true));
  useSocketEvent("enrollment:changes_requested", () => fetchAnalytics(selectedSemester, selectedAcademicYear, true));
  useSocketEvent("enrollment:rejected", () => fetchAnalytics(selectedSemester, selectedAcademicYear, true));
  useSocketEvent("document:verified", () => fetchAnalytics(selectedSemester, selectedAcademicYear, true));
  useSocketEvent("scholar:archived", () => fetchAnalytics(selectedSemester, selectedAcademicYear, true));
  useSocketEvent("scholar:restored", () => fetchAnalytics(selectedSemester, selectedAcademicYear, true));

  // Dynamic filter lists strictly from the database
  const availableYears = useMemo(() => {
    return data?.filterOptions?.availableAcademicYears || [];
  }, [data?.filterOptions?.availableAcademicYears]);

  // Semesters that actually exist in the database for the selected Academic Year (supports 1st/2nd Sem, Trimesters, etc.)
  const availableSemesters = useMemo(() => {
    if (selectedAcademicYear && data?.filterOptions?.termsByYear?.[selectedAcademicYear]) {
      const termsForYear = data.filterOptions.termsByYear[selectedAcademicYear];
      if (termsForYear.length > 0) return termsForYear;
    }
    return data?.filterOptions?.availableSemesters || [];
  }, [selectedAcademicYear, data?.filterOptions?.termsByYear, data?.filterOptions?.availableSemesters]);

  const handleYearChange = (newYear: string) => {
    setSelectedAcademicYear(newYear);
    // Find valid semesters for this specific school year
    const validSemesters =
      newYear !== "ALL" && data?.filterOptions?.termsByYear?.[newYear]
        ? data.filterOptions.termsByYear[newYear]
        : data?.filterOptions?.availableSemesters || [];

    let nextSem = selectedSemester;
    if (!validSemesters.includes(selectedSemester) && validSemesters.length > 0) {
      nextSem = validSemesters[0];
      setSelectedSemester(nextSem);
    }
    fetchAnalytics(nextSem, newYear);
  };

  const handleSemesterChange = (newSemester: string) => {
    setSelectedSemester(newSemester);
    fetchAnalytics(newSemester, selectedAcademicYear);
  };

  const handleExplain = async (
    chartType: string,
    title: string,
    metrics: Record<string, unknown>,
    category?: string,
  ) => {
    setAiTitle(title);
    setAiCategory(category);
    setAiExplanation(null);
    setAiError(null);
    setAiLoading(true);
    setAiModalOpen(true);

    try {
      const res = await explainAnalyticsChart({
        chartType,
        title,
        category,
        metrics,
      });
      setAiExplanation(res);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "Could not generate AI explanation.";
      setAiError(errMsg);
    } finally {
      setAiLoading(false);
    }
  };

  const termLabel = useMemo(() => {
    if (!selectedSemester && !selectedAcademicYear) return "Active Term";
    if (selectedAcademicYear === "ALL") {
      return selectedSemester || "All Years";
    }
    return `${selectedSemester}, SY ${selectedAcademicYear}`;
  }, [selectedSemester, selectedAcademicYear]);

  const isHistoricalTerm = Boolean(data?.filterOptions?.isHistoricalTerm);
  const graduationClassYear = data?.filterOptions?.graduationClassYear ?? null;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#FAF8F5]">
      {/* Top Header: Semester [Dropdown] SY [Dropdown] [Export button] [notification button] */}
      <PageHeader
        title="Analytics"
        subtitle="Financial disbursement progress & academic compliance tracking"
        notificationPlacement="end"
        actions={
          <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap">
            {/* Semester / Trimester Filter (Strictly Database-Sourced) */}
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-muted-foreground hidden sm:inline">Semester</span>
              <Select
                value={selectedSemester}
                onValueChange={handleSemesterChange}
                disabled={loading || availableSemesters.length === 0}
              >
                <SelectTrigger className="h-8.5 min-w-32 max-w-44 rounded-xl border-line/80 bg-white text-xs font-semibold text-[#14213a] shadow-2xs">
                  <SelectValue placeholder={availableSemesters[0] || "Semester"} />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-line bg-white shadow-xl">
                  {availableSemesters.map((sem) => (
                    <SelectItem key={sem} value={sem}>
                      {sem}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* School Year (SY) Filter (Strictly Database-Sourced) */}
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-muted-foreground hidden sm:inline">SY</span>
              <Select
                value={selectedAcademicYear}
                onValueChange={handleYearChange}
                disabled={loading || availableYears.length === 0}
              >
                <SelectTrigger className="h-8.5 w-28 sm:w-32 rounded-xl border-line/80 bg-white text-xs font-semibold text-[#14213a] shadow-2xs">
                  <SelectValue placeholder={availableYears[0] || "School Year"} />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-line bg-white shadow-xl">
                  {availableYears.map((ay) => (
                    <SelectItem key={ay} value={ay}>
                      {ay}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Export CSV Button */}
            <ExportAnalyticsButton data={data} userRole="COORDINATOR" termLabel={termLabel} />
          </div>
        }
      />

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
        {loading ? (
          <AnalyticsSkeleton />
        ) : error && !data ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-xs text-rose-800">
            <p className="font-bold">Failed to load analytics</p>
            <p className="mt-1 text-muted-foreground">{error}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fetchAnalytics(selectedSemester, selectedAcademicYear)}
              className="mt-4 rounded-xl text-xs"
            >
              Retry
            </Button>
          </div>
        ) : data ? (
          <>
            {/* 1. Financial Aspect */}
            {data.financialAspect && (
              <FinancialAnalyticsCard
                data={data.financialAspect}
                narrative={data.descriptiveNarratives?.financialSummary}
                termLabel={termLabel}
                isHistoricalTerm={isHistoricalTerm}
                onExplain={handleExplain}
                onSelectMetric={handleSelectMetric}
              />
            )}

            {/* 2. Academic Aspect */}
            {data.academicAspect && (
              <AcademicAnalyticsCard
                data={data.academicAspect}
                narrative={data.descriptiveNarratives?.academicSummary}
                termLabel={termLabel}
                globalThreshold={data.globalThresholdPercent}
                isHistoricalTerm={isHistoricalTerm}
                graduationClassYear={graduationClassYear}
                onExplain={handleExplain}
                onSelectMetric={handleSelectMetric}
              />
            )}

            {/* 3. Operational Scholar Status Table */}
            <ScholarStatusRosterTable
              scholars={data.scholars || []}
              termLabel={termLabel}
              isHistoricalTerm={isHistoricalTerm}
            />
          </>
        ) : null}
      </main>

      {/* Card Drill-Down Slide-Over Drawer */}
      <AnalyticsDrilldownDrawer
        selection={drilldown}
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        scholars={data?.scholars || []}
        termLabel={termLabel}
        userRole="COORDINATOR"
        isHistoricalTerm={isHistoricalTerm}
        graduationClassYear={graduationClassYear}
      />

      {/* AI Explanation Modal */}
      <AiChartExplanationModal
        isOpen={aiModalOpen}
        onClose={() => setAiModalOpen(false)}
        title={aiTitle}
        category={aiCategory}
        loading={aiLoading}
        explanation={aiExplanation}
        error={aiError}
      />
    </div>
  );
}
