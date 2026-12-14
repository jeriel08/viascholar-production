"use client";

import { AlertTriangle, ArrowRight, CalendarClock, FileSpreadsheet, GraduationCap, MessageSquare } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useSocketEvent } from "@/contexts/SocketContext";
import {
  type DeadlineRequirementType,
  getMyDeadlines,
  type ScholarMyDeadlineItem,
} from "@/lib/api/deadlines";

interface ScholarDeadlinesBannerProps {
  variant?: "banner" | "chip";
  requirementType?: DeadlineRequirementType;
}

const ACTIONABLE_STATUSES = new Set(["OVERDUE", "NEEDS_ACTION", "UPCOMING", "NOT_SUBMITTED"]);

export function ScholarDeadlinesBanner({
  variant = "banner",
  requirementType,
}: ScholarDeadlinesBannerProps) {
  const [items, setItems] = useState<ScholarMyDeadlineItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  const loadDeadlines = useCallback(async () => {
    try {
      const res = await getMyDeadlines();
      setItems(res.deadlines || []);
    } catch {
      // Silently skip if scholar profile or deadlines unavailable
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    loadDeadlines();
  }, [loadDeadlines]);

  useSocketEvent("deadline:updated", loadDeadlines);
  useSocketEvent("baseline:frozen", loadDeadlines);
  useSocketEvent("baseline:unfrozen", loadDeadlines);
  useSocketEvent("enrollment:submitted_for_review", loadDeadlines);
  useSocketEvent("enrollment:approved", loadDeadlines);
  useSocketEvent("grade_report:submitted", loadDeadlines);
  useSocketEvent("grade_report:verified", loadDeadlines);

  if (!loaded || items.length === 0) return null;

  if (variant === "chip" && requirementType) {
    const match = items.find((d) => d.requirement_type === requirementType);
    if (
      !match ||
      match.status === "NOT_APPLICABLE" ||
      match.status === "EXEMPT" ||
      match.status === "CURRENTLY_ENROLLED"
    ) {
      return null;
    }

    const dueLabel = new Date(match.due_date).toLocaleDateString("en-PH", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });

    const isOverdue = match.status === "OVERDUE";
    const isSubmitted = match.status === "SUBMITTED";
    const isOnHold = match.status === "ON_HOLD";

    return (
      <div
        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl border px-4 py-3 text-xs shadow-2xs ${
          isOnHold
            ? "border-violet-200 bg-violet-50/75 text-violet-950"
            : isSubmitted
              ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
              : isOverdue
                ? "border-rose-300 bg-rose-50/80 text-rose-950"
                : "border-[#f1b71e]/45 bg-[#fceec4]/35 text-[#705009]"
        }`}
      >
        <div className="flex items-start sm:items-center gap-2.5 min-w-0">
          <div
            className={`flex size-7 shrink-0 items-center justify-center rounded-lg ${
              isOnHold
                ? "bg-violet-100 text-violet-700"
                : isSubmitted
                  ? "bg-emerald-100 text-emerald-700"
                  : isOverdue
                    ? "bg-rose-100 text-rose-700"
                    : "bg-[#f1b71e]/25 text-[#8a6410]"
            }`}
          >
            <CalendarClock className="size-4" />
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
            <span className="leading-relaxed">
              <strong className="font-bold">
                A.Y. {match.academic_year} • {match.semester}
              </strong>{" "}
              due date: <strong className="font-bold">{dueLabel}</strong>
              {match.grace_period_days > 0 ? ` (+${match.grace_period_days}d grace)` : ""}
            </span>
            <Badge variant="outline" className="h-5 rounded-full px-2 text-[10px] font-semibold bg-white/90">
              {match.status_detail}
            </Badge>
          </div>
        </div>

        {!isSubmitted && !isOnHold && (
          <Button
            asChild
            size="sm"
            variant="outline"
            className={`h-7.5 shrink-0 self-start sm:self-center rounded-full bg-white px-3 text-[11px] font-semibold shadow-2xs ${
              isOverdue
                ? "border-rose-300 text-rose-900! hover:bg-rose-50"
                : "border-[#f1b71e]/50 text-[#705009]! hover:bg-[#fceec4]/50"
            }`}
          >
            <Link href="/scholarMessage" className="inline-flex items-center gap-1.5">
              <MessageSquare className="size-3" />
              <span>Experiencing a delay? Message Coordinator</span>
            </Link>
          </Button>
        )}
      </div>
    );
  }

  const actionable = items.filter((d) => ACTIONABLE_STATUSES.has(d.status));
  if (actionable.length === 0) return null;

  const overdueCount = actionable.filter((d) => d.status === "OVERDUE").length;
  const hasOverdue = overdueCount > 0;

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border p-4 sm:p-5 shadow-2xs space-y-4 ${
        hasOverdue
          ? "border-rose-300 bg-rose-50/80 text-rose-950"
          : "border-[#f1b71e]/45 bg-[#fceec4]/35 text-[#8a6410]"
      }`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl ${
              hasOverdue ? "bg-rose-100 text-rose-700" : "bg-[#f1b71e]/25 text-[#8a6410]"
            }`}
          >
            {hasOverdue ? <AlertTriangle className="size-5" /> : <CalendarClock className="size-5" />}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`font-bold text-sm ${hasOverdue ? "text-rose-950" : "text-[#705009]"}`}>
                {hasOverdue ? "Overdue Requirement Submission" : "Upcoming Requirement Deadlines"}
              </span>
              <Badge
                className={`h-5 rounded-full px-2 text-[10px] font-bold ${
                  hasOverdue
                    ? "border-rose-300 bg-rose-100 text-rose-800"
                    : "border-[#f1b71e]/50 bg-[#fceec4] text-[#8a6410]"
                }`}
              >
                {hasOverdue ? `${overdueCount} Overdue` : `${actionable.length} Pending`}
              </Badge>
            </div>
            <p
              className={`mt-1 text-xs leading-relaxed max-w-2xl ${
                hasOverdue ? "text-rose-900/90" : "text-[#8a6410]/90"
              }`}
            >
              You can still submit late documents once released by your school, or message your Coordinator about any
              delay.
            </p>
          </div>
        </div>

        <Button
          asChild
          size="sm"
          variant="outline"
          className={`h-8.5 shrink-0 self-start sm:self-center rounded-full bg-white px-3.5 text-xs font-semibold shadow-2xs ${
            hasOverdue
              ? "border-rose-300 text-rose-900! hover:bg-rose-50"
              : "border-[#f1b71e]/50 text-[#705009]! hover:bg-[#fceec4]/50"
          }`}
        >
          <Link href="/scholarMessage" className="inline-flex items-center gap-1.5">
            <MessageSquare className="size-3.5" />
            <span>Message Coordinator</span>
          </Link>
        </Button>
      </div>

      <div className={actionable.length > 1 ? "grid grid-cols-1 lg:grid-cols-2 gap-3" : "grid grid-cols-1 gap-3"}>
        {actionable.map((d) => {
          const dueLabel = new Date(d.due_date).toLocaleDateString("en-PH", {
            month: "short",
            day: "numeric",
            year: "numeric",
          });
          const itemOverdue = d.status === "OVERDUE";
          const RequirementIcon = d.requirement_type === "GRADES" ? GraduationCap : FileSpreadsheet;

          return (
            <div
              key={d.deadline_id}
              className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border bg-white p-3.5 sm:px-4 sm:py-3.5 shadow-2xs ${
                itemOverdue ? "border-rose-200/80" : "border-[#f1b71e]/35"
              }`}
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <div
                  className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl ${
                    itemOverdue ? "bg-rose-50 text-rose-700" : "bg-[#0a4f42]/10 text-[#0a4f42]"
                  }`}
                >
                  <RequirementIcon className="size-4.5" />
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs sm:text-[13px] font-bold text-[#14213a] leading-snug">
                      {d.requirement_label}
                    </span>
                    <Badge
                      className={`h-5 rounded-full px-2 text-[10px] font-semibold shrink-0 ${
                        itemOverdue
                          ? "bg-rose-100 text-rose-800 border-rose-200"
                          : "bg-[#fceec4] text-[#8a6410] border-[#f1b71e]/50"
                      }`}
                    >
                      {d.status_detail}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                    <span>
                      A.Y. {d.academic_year} • {d.semester}
                    </span>
                    <span className="text-muted-foreground/40">•</span>
                    <span>
                      Due <strong className="font-semibold text-foreground">{dueLabel}</strong>
                      {d.grace_period_days > 0 ? ` (+${d.grace_period_days}d grace)` : ""}
                    </span>
                  </div>

                  {d.instructions?.trim() && (
                    <p className="text-[11px] text-muted-foreground/90 leading-relaxed line-clamp-2">
                      {d.instructions}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center sm:justify-end shrink-0">
                <Button
                  asChild
                  size="sm"
                  className={`h-8.5 w-full sm:w-auto rounded-full px-4 text-xs font-semibold text-white! shadow-2xs ${
                    itemOverdue ? "bg-rose-700 hover:bg-rose-800" : "bg-[#0a4f42] hover:bg-[#083e34]"
                  }`}
                >
                  <Link
                    href={d.action_path}
                    style={{ color: "#ffffff" }}
                    className="inline-flex items-center justify-center gap-1.5 text-white!"
                  >
                    <span className="text-white!">
                      {d.requirement_type === "GRADES" ? "Submit Grades" : "Submit Enrollment"}
                    </span>
                    <ArrowRight className="size-3.5 text-white" />
                  </Link>
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
