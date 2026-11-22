"use client";

import { CheckCircle2, Clock, Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { DeadlineComplianceItem } from "@/lib/api/deadlines";

export function DeadlineStatusBadge({ item }: { item: DeadlineComplianceItem }) {
  switch (item.status) {
    case "OVERDUE":
      return (
        <Badge className="h-auto whitespace-normal text-left leading-snug py-0.5 bg-rose-100 text-rose-800 border-rose-200 text-[11px] font-semibold">
          Overdue · {item.days_overdue}d
        </Badge>
      );
    case "NEEDS_ACTION":
      if (item.revision?.is_stalled) {
        return (
          <Badge className="h-auto whitespace-normal text-left leading-snug py-0.5 bg-rose-100 text-rose-900 border-rose-300 text-[11px] font-semibold">
            Revision Stalled · {item.revision.days_since_requested}d
          </Badge>
        );
      }
      if (item.revision) {
        return (
          <Badge className="h-auto whitespace-normal text-left leading-snug py-0.5 bg-amber-100 text-amber-900 border-amber-300 text-[11px] font-semibold">
            Needs Re-submission ·{" "}
            {item.revision.days_since_requested === 0
              ? "Today"
              : `${item.revision.days_since_requested}d ago`}
          </Badge>
        );
      }
      return (
        <Badge className="h-auto whitespace-normal text-left leading-snug py-0.5 bg-amber-100 text-amber-900 border-amber-300 text-[11px] font-semibold">
          Needs Re-submission
        </Badge>
      );
    case "UPCOMING":
      return (
        <Badge className="h-auto whitespace-normal text-left leading-snug py-0.5 bg-amber-50 text-amber-800 border-amber-200 text-[11px] font-semibold">
          Due in {item.days_remaining}d
        </Badge>
      );
    case "NOT_SUBMITTED":
      return (
        <Badge
          variant="outline"
          className="h-auto whitespace-normal text-left leading-snug py-0.5 border-line text-navy text-[11px] font-semibold"
        >
          Pending ({item.days_remaining}d left)
        </Badge>
      );
    case "SUBMITTED": {
      const stage = item.submission?.review_stage;
      const isLate = Boolean(item.is_late || item.submission?.is_late);
      const daysLate = item.days_late ?? item.submission?.days_late ?? 0;

      const stageBadge =
        stage === "VERIFIED_READY" ? (
          <Badge className="h-auto whitespace-normal text-left leading-snug py-0.5 bg-indigo-50 text-indigo-800 border-indigo-200 text-[11px] font-semibold gap-1">
            <CheckCircle2 className="size-3 text-indigo-600 shrink-0" /> Verified · Ready to Endorse
          </Badge>
        ) : stage === "PENDING_AUDIT" ? (
          <Badge className="h-auto whitespace-normal text-left leading-snug py-0.5 bg-amber-50 text-amber-900 border-amber-200 text-[11px] font-semibold gap-1">
            Submitted · Awaiting Audit
          </Badge>
        ) : stage === "ENDORSED" ? (
          <Badge className="h-auto whitespace-normal text-left leading-snug py-0.5 bg-emerald-50 text-emerald-800 border-emerald-200 text-[11px] font-semibold gap-1">
            <CheckCircle2 className="size-3 shrink-0" />{" "}
            {item.requirement_type === "ENROLLMENT" ? "Endorsed to Grantor" : "Verified"}
          </Badge>
        ) : (
          <Badge className="h-auto whitespace-normal text-left leading-snug py-0.5 bg-emerald-50 text-emerald-800 border-emerald-200 text-[11px] font-semibold gap-1">
            <CheckCircle2 className="size-3 shrink-0" /> Submitted
          </Badge>
        );

      if (!isLate) return stageBadge;

      return (
        <div className="inline-flex flex-wrap items-center gap-1">
          {stageBadge}
          <Badge className="h-auto whitespace-normal text-left leading-snug py-0.5 bg-orange-50 text-orange-800 border-orange-200 text-[11px] font-semibold gap-1">
            <Clock className="size-3 text-orange-600 shrink-0" /> Late · {daysLate}d
          </Badge>
        </div>
      );
    }
    case "ON_HOLD":
      return (
        <Badge className="h-auto whitespace-normal text-left leading-snug py-0.5 bg-violet-50 text-violet-800 border-violet-200 text-[11px] font-semibold gap-1">
          <Lock className="size-3 text-violet-600 shrink-0" /> On Hold
          {item.lock?.label ? ` · ${item.lock.label}` : ""}
        </Badge>
      );
    case "CURRENTLY_ENROLLED":
      return (
        <Badge className="h-auto whitespace-normal text-left leading-snug py-0.5 bg-sky-50 text-sky-800 border-sky-200 text-[11px] font-semibold">
          Currently Enrolled
        </Badge>
      );
    case "EXEMPT":
      return (
        <Badge className="h-auto whitespace-normal text-left leading-snug py-0.5 bg-slate-100 text-slate-700 border-slate-200 text-[11px] font-semibold">
          Exempt
        </Badge>
      );
    default:
      return (
        <Badge
          variant="outline"
          className="h-auto whitespace-normal text-left leading-snug py-0.5 border-line text-muted-foreground text-[11px]"
        >
          Not Applicable
        </Badge>
      );
  }
}
