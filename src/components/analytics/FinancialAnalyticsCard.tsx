"use client";

import { CheckCircle2, ChevronRight, Clock, DollarSign, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import type { FinancialAspectData } from "@/lib/api/analytics";
import type { AnalyticsDrilldownSelection } from "./AnalyticsDrilldownDrawer";

interface FinancialAnalyticsCardProps {
  data: FinancialAspectData;
  narrative?: string;
  termLabel: string;
  isHistoricalTerm?: boolean;
  onExplain: (chartType: string, title: string, metrics: Record<string, unknown>) => void;
  onSelectMetric?: (selection: AnalyticsDrilldownSelection) => void;
}

export function FinancialAnalyticsCard({
  data,
  narrative,
  termLabel,
  isHistoricalTerm = false,
  onExplain,
  onSelectMetric,
}: FinancialAnalyticsCardProps) {
  const formatPhp = (val: number) => {
    return new Intl.NumberFormat("en-PH", {
      style: "currency",
      currency: "PHP",
      maximumFractionDigits: 0,
    }).format(val || 0);
  };

  const handleExplain = () => {
    onExplain("FINANCIAL_DISBURSEMENT_SUMMARY", "Semester Financial & Disbursement Overview", {
      disbursedPercent: data.disbursedPercent,
      undisbursedPercent: data.undisbursedPercent,
      disbursedCount: data.disbursedCount,
      undisbursedCount: data.undisbursedCount,
      totalSemesterAssessment: data.totalSemesterAssessment,
      totalDisbursedAmount: data.totalDisbursedAmount,
      totalPendingAmount: data.totalPendingAmount,
      totalScholarsCount: data.totalScholarsCount,
      isHistoricalTerm,
      termLabel,
    });
  };

  return (
    <Card className="rounded-2xl border-line/80 bg-white shadow-2xs hover:shadow-xs transition-all overflow-hidden">
      {/* Header with Title, Term Badge & Explain Button */}
      <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between p-5 pb-3 border-b border-line/50 gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex size-8.5 items-center justify-center rounded-xl bg-[#0a4f42]/10 text-[#0a4f42]">
            <DollarSign className="size-4" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-bold text-[#14213a]">Financial Aspect: Semester Disbursements</h2>
              <Badge variant="outline" className="text-[10px] bg-[#FAF8F5] text-muted-foreground border-line">
                {termLabel}
              </Badge>
              {isHistoricalTerm && (
                <Badge className="text-[10px] bg-slate-100 text-slate-700 border border-slate-200 font-semibold">
                  Historical Snapshot
                </Badge>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground">Disbursement progress & semester imbursement summary</p>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          title="Explain with AI"
          onClick={handleExplain}
          className="h-8 gap-1.5 rounded-lg border-[#0a4f42]/30 bg-[#0a4f42]/5 text-xs font-semibold text-[#0a4f42] hover:bg-[#0a4f42]/10"
        >
          <Sparkles className="size-3.5" />
          <span>Explain</span>
        </Button>
      </CardHeader>

      <CardContent className="p-5 space-y-5">
        {/* Core Percentage Breakdown: Disbursed vs Undisbursed Scholars */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* 1. Given Disbursement */}
          <button
            type="button"
            onClick={() => onSelectMetric?.({ kind: "DISBURSED" })}
            className="group text-left w-full rounded-xl border border-line/70 bg-[#FAF8F5]/80 p-4 space-y-3 relative overflow-hidden cursor-pointer transition-all hover:border-[#0a4f42]/50 hover:bg-white hover:shadow-sm hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a4f42]/40"
          >
            <div className="absolute top-0 left-0 h-1 w-full bg-[#0a4f42]" />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="size-4 text-[#0a4f42]" />
                <span className="text-xs font-bold text-[#14213a]">Disbursed Scholars</span>
              </div>
              <Badge className="rounded-full bg-[#ddeee3] text-[#0a4f42] border-none text-[10px] font-bold">
                Completed
              </Badge>
            </div>

            <div className="flex items-baseline justify-between">
              <span className="text-3xl font-black text-[#0a4f42] tracking-tight">{data.disbursedPercent}%</span>
              <span className="text-xs font-semibold text-muted-foreground">
                {data.disbursedCount} of {data.totalScholarsCount} Scholars
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="h-2 w-full rounded-full bg-white border border-line/60 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#0a4f42] transition-all"
                  style={{ width: `${Math.min(100, data.disbursedPercent)}%` }}
                />
              </div>
              <div className="flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
                <span>
                  {isHistoricalTerm
                    ? "Scholars who received their scholarship check / funds for this term"
                    : "Scholars who have officially received their scholarship check / funds"}
                </span>
                <span className="inline-flex items-center gap-0.5 shrink-0 font-semibold text-[#0a4f42] opacity-80 group-hover:opacity-100">
                  View list
                  <ChevronRight className="size-3 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </div>
          </button>

          {/* 2. Not Given Disbursement */}
          <button
            type="button"
            onClick={() => onSelectMetric?.({ kind: "UNDISBURSED" })}
            className="group text-left w-full rounded-xl border border-line/70 bg-[#FAF8F5]/80 p-4 space-y-3 relative overflow-hidden cursor-pointer transition-all hover:border-amber-400/70 hover:bg-white hover:shadow-sm hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/40"
          >
            <div className="absolute top-0 left-0 h-1 w-full bg-amber-500" />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="size-4 text-amber-600" />
                <span className="text-xs font-bold text-[#14213a]">Undisbursed Scholars</span>
              </div>
              <Badge className="rounded-full bg-amber-100 text-amber-800 border-none text-[10px] font-bold">
                {isHistoricalTerm ? "No Disbursement" : "Pending / Late"}
              </Badge>
            </div>

            <div className="flex items-baseline justify-between">
              <span className="text-3xl font-black text-amber-700 tracking-tight">{data.undisbursedPercent}%</span>
              <span className="text-xs font-semibold text-muted-foreground">
                {data.undisbursedCount} of {data.totalScholarsCount} Scholars
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="h-2 w-full rounded-full bg-white border border-line/60 overflow-hidden">
                <div
                  className="h-full rounded-full bg-amber-500 transition-all"
                  style={{ width: `${Math.min(100, data.undisbursedPercent)}%` }}
                />
              </div>
              <div className="flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
                <span>
                  {isHistoricalTerm
                    ? "Scholars without a recorded disbursement for this term"
                    : "Pending authorization or waiting for late Statement of Account (SOA) submissions"}
                </span>
                <span className="inline-flex items-center gap-0.5 shrink-0 font-semibold text-amber-700 opacity-80 group-hover:opacity-100">
                  View list
                  <ChevronRight className="size-3 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </div>
          </button>
        </div>

        {/* Semester Imbursement Summary (Total to Imburse, Disbursed, Pending) */}
        <div className="rounded-xl border border-line/80 bg-white p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Semester Imbursement Summary
            </span>
            <span className="text-[11px] text-muted-foreground">CRDC Grant Allocation</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Total Imbursement */}
            <button
              type="button"
              onClick={() => onSelectMetric?.({ kind: "TOTAL_IMBURSEMENT" })}
              className="group text-left w-full p-3 rounded-lg border border-line/60 bg-[#FAF8F5]/50 space-y-1 cursor-pointer transition-all hover:border-[#14213a]/40 hover:bg-white hover:shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213a]/30"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold text-muted-foreground uppercase">
                  {isHistoricalTerm ? "Total Assessed" : "Total to Imburse"}
                </span>
                <ChevronRight className="size-3 text-muted-foreground opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100" />
              </div>
              <p className="text-lg font-black text-[#14213a] tabular-nums">
                {formatPhp(data.totalSemesterAssessment)}
              </p>
              <p className="text-[10px] text-muted-foreground">Approved tuition & school fees</p>
            </button>

            {/* Total Disbursed */}
            <button
              type="button"
              onClick={() => onSelectMetric?.({ kind: "DISBURSED_AMOUNT" })}
              className="group text-left w-full p-3 rounded-lg border border-line/60 bg-[#FAF8F5]/50 space-y-1 cursor-pointer transition-all hover:border-[#0a4f42]/50 hover:bg-white hover:shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a4f42]/30"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold text-[#0a4f42] uppercase">
                  {isHistoricalTerm ? "Total Disbursed" : "Disbursed to Date"}
                </span>
                <ChevronRight className="size-3 text-[#0a4f42] opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100" />
              </div>
              <p className="text-lg font-black text-[#0a4f42] tabular-nums">{formatPhp(data.totalDisbursedAmount)}</p>
              <p className="text-[10px] text-muted-foreground">Released to institutions/scholars</p>
            </button>

            {/* Remaining Pending */}
            <button
              type="button"
              onClick={() => onSelectMetric?.({ kind: "PENDING_IMBURSEMENT" })}
              className="group text-left w-full p-3 rounded-lg border border-line/60 bg-[#FAF8F5]/50 space-y-1 cursor-pointer transition-all hover:border-amber-400/70 hover:bg-white hover:shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/30"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold text-amber-700 uppercase">
                  {isHistoricalTerm ? "Undisbursed Balance" : "Pending Imbursement"}
                </span>
                <ChevronRight className="size-3 text-amber-700 opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100" />
              </div>
              <p className="text-lg font-black text-amber-700 tabular-nums">{formatPhp(data.totalPendingAmount)}</p>
              <p className="text-[10px] text-muted-foreground">
                {isHistoricalTerm ? "Unrecorded or undisbursed balance" : "Awaiting release or late SOA review"}
              </p>
            </button>
          </div>
        </div>

        {/* Descriptive Analytics Narrative (Capstone Feature) */}
        {narrative && (
          <div className="rounded-xl border border-teal-200/80 bg-teal-50/40 p-4 text-xs text-teal-950 space-y-1.5">
            <div className="flex items-center gap-1.5 font-bold text-[#0a4f42]">
              <Sparkles className="size-3.5" />
              <span>Descriptive Summary</span>
            </div>
            <p className="leading-relaxed text-slate-700">{narrative}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
