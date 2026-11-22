"use client";

import { BellRing, CalendarClock, Loader2, Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import type { DeadlineRequirementType, SubmissionDeadline } from "@/lib/api/deadlines";

interface DeadlinesListSidebarProps {
  deadlines: SubmissionDeadline[];
  loading: boolean;
  selectedId: number | null;
  onSelect: (deadlineId: number) => void;
  onCreateNew: () => void;
  onRunReminders?: () => void;
  runningReminders?: boolean;
}

export function DeadlinesListSidebar({
  deadlines,
  loading,
  selectedId,
  onSelect,
  onCreateNew,
  onRunReminders,
  runningReminders = false,
}: DeadlinesListSidebarProps) {
  const [search, setSearch] = useState("");
  const [statusMode, setStatusMode] = useState<"ALL" | "ACTIVE" | "PAUSED">("ALL");
  const [reqFilter, setReqFilter] = useState<"ALL" | DeadlineRequirementType>("ALL");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return deadlines.filter((d) => {
      if (statusMode === "ACTIVE" && !d.is_active) return false;
      if (statusMode === "PAUSED" && d.is_active) return false;
      if (reqFilter !== "ALL" && d.requirement_type !== reqFilter) return false;
      if (q) {
        const hay = [
          d.academic_year,
          d.semester,
          d.school?.school_name || "All Schools",
          d.title,
          d.requirement_type === "GRADES" ? "Term Grades CCG" : "Enrollment COR SOA",
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [deadlines, search, statusMode, reqFilter]);

  return (
    <Card className="rounded-2xl border-line bg-white shadow-2xs">
      <CardHeader className="p-4 pb-3 space-y-3 border-b border-line">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-xl bg-tint text-navy">
              <CalendarClock className="size-4" />
            </span>
            <div>
              <CardTitle className="text-sm font-bold text-navy">Configured Deadlines</CardTitle>
              <p className="text-[11px] text-muted-foreground">
                {deadlines.length} {deadlines.length === 1 ? "deadline" : "deadlines"} total
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onRunReminders && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={runningReminders}
                onClick={onRunReminders}
                title="Run today's automated deadline reminder sweep now"
                className="h-8 gap-1 rounded-lg border-line px-2.5 text-xs font-semibold text-navy hover:bg-[#FAF8F5]"
              >
                {runningReminders ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <BellRing className="size-3.5" />
                )}
                <span className="hidden sm:inline">Auto-Remind</span>
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              onClick={onCreateNew}
              className="h-8 gap-1 rounded-lg bg-navy px-2.5 text-xs font-semibold text-white hover:bg-navy/90"
            >
              <Plus className="size-3.5" />
              Set Deadline
            </Button>
          </div>
        </div>

        <div className="relative">
          <Search className="size-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search term, school, or requirement..."
            className="h-8.5 pl-8 text-xs bg-[#FAF9F7]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex rounded-lg border border-line bg-[#FAF9F7] p-0.5 text-[11px]">
            {(
              [
                { value: "ALL", label: "All" },
                { value: "ACTIVE", label: "Active" },
                { value: "PAUSED", label: "Paused" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setStatusMode(opt.value)}
                className={`rounded-md px-2 py-0.5 font-semibold transition-colors ${
                  statusMode === opt.value ? "bg-navy text-white" : "text-muted-foreground hover:text-navy"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-lg border border-line bg-[#FAF9F7] p-0.5 text-[11px]">
            {(
              [
                { value: "ALL", label: "All" },
                { value: "ENROLLMENT", label: "Enrollment" },
                { value: "GRADES", label: "Grades" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setReqFilter(opt.value)}
                className={`rounded-md px-2 py-0.5 font-semibold transition-colors ${
                  reqFilter === opt.value ? "bg-navy text-white" : "text-muted-foreground hover:text-navy"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-3 space-y-2 max-h-[680px] overflow-y-auto">
        {loading ? (
          <div className="space-y-2">
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line bg-[#FAF9F7] p-6 text-center text-xs text-muted-foreground">
            {deadlines.length === 0
              ? "No deadlines set yet. Click Set Deadline to create your first Enrollment or Grades cutoff."
              : "No deadlines match your search or filter."}
          </div>
        ) : (
          filtered.map((d) => {
            const isSelected = d.deadline_id === selectedId;
            const reqLabel = d.requirement_type === "GRADES" ? "Term Grades (CCG)" : "Enrollment (COR & SOA)";
            const scopeLabel = d.school?.school_name || "All Schools";
            const dueLabel = new Date(d.due_date).toLocaleDateString("en-PH", {
              month: "short",
              day: "numeric",
              year: "numeric",
            });
            const s = d.summary;
            const pendingOnly = s ? Math.max(0, s.missing_count - s.overdue_count) : 0;

            return (
              <button
                key={d.deadline_id}
                type="button"
                onClick={() => onSelect(d.deadline_id)}
                className={`w-full text-left rounded-xl border p-3 transition-all space-y-2 ${
                  isSelected
                    ? "border-navy bg-[#FAF8F5] ring-1 ring-navy/20 shadow-2xs"
                    : "border-line bg-white hover:border-navy/35 hover:bg-[#FAF9F7]"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <Badge
                    className={`text-[10px] font-semibold ${
                      d.requirement_type === "GRADES"
                        ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                        : "bg-teal-50 text-[#0a4f42] border-teal-200"
                    }`}
                  >
                    {reqLabel}
                  </Badge>
                  <Badge
                    variant="outline"
                    className={`text-[10px] font-semibold ${
                      d.is_active
                        ? "bg-white text-navy border-line"
                        : "bg-slate-100 text-muted-foreground border-slate-200"
                    }`}
                  >
                    {d.is_active ? "Active" : "Paused"}
                  </Badge>
                </div>

                <div>
                  <p className="text-xs font-bold text-navy leading-snug">
                    A.Y. {d.academic_year} • {d.semester}
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                    {scopeLabel} • Due <strong className="text-foreground">{dueLabel}</strong>
                    {d.grace_period_days > 0 ? ` (+${d.grace_period_days}d grace)` : ""}
                  </p>
                </div>

                {s && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[10px]">
                    <span className="rounded-md bg-[#eef1f5] px-1.5 py-0.5 font-semibold text-navy">
                      {s.covered_count} covered
                    </span>
                    {s.overdue_count > 0 && (
                      <span className="rounded-md bg-rose-100 px-1.5 py-0.5 font-semibold text-rose-800">
                        {s.overdue_count} overdue
                      </span>
                    )}
                    {pendingOnly > 0 && (
                      <span className="rounded-md bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-900">
                        {pendingOnly} due
                      </span>
                    )}
                    {(s.stalled_revisions_count ?? 0) > 0 && (
                      <span className="rounded-md bg-rose-100 px-1.5 py-0.5 font-semibold text-rose-800">
                        {s.stalled_revisions_count} stalled
                      </span>
                    )}
                    {s.currently_enrolled_count > 0 && (
                      <span className="rounded-md bg-sky-100 px-1.5 py-0.5 font-semibold text-sky-800">
                        {s.currently_enrolled_count} ongoing
                      </span>
                    )}
                    {(s.on_hold_count ?? 0) > 0 && (
                      <span className="rounded-md bg-violet-100 px-1.5 py-0.5 font-semibold text-violet-800">
                        {s.on_hold_count} on hold
                      </span>
                    )}
                    {(s.verified_ready_count ?? 0) > 0 && (
                      <span className="rounded-md bg-indigo-100 px-1.5 py-0.5 font-semibold text-indigo-800">
                        {s.verified_ready_count} ready
                      </span>
                    )}
                    {(s.pending_audit_count ?? 0) > 0 && (
                      <span className="rounded-md bg-teal-100 px-1.5 py-0.5 font-semibold text-teal-900">
                        {s.pending_audit_count} to verify
                      </span>
                    )}
                    {s.submitted_count > 0 && (
                      <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 font-semibold text-emerald-800">
                        {s.submitted_count} submitted
                      </span>
                    )}
                    {(s.submitted_late_count ?? 0) > 0 && (
                      <span className="rounded-md bg-orange-100 px-1.5 py-0.5 font-semibold text-orange-800">
                        {s.submitted_late_count} late
                      </span>
                    )}
                  </div>
                )}
              </button>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}
