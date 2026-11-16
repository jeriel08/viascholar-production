"use client";

import { ArrowLeftRight, CheckCircle2, Clock, FileText, GraduationCap, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { AcademicChangeRequest } from "@/lib/api/baseline";

interface AcademicChangeRequestsTabProps {
  items: AcademicChangeRequest[];
  loading: boolean;
  searchQuery: string;
  readOnly?: boolean;
  onSelectRequest: (req: AcademicChangeRequest) => void;
}

const CHANGE_LABEL: Record<string, string> = {
  PROGRAM_SHIFT: "Program Shift",
  SCHOOL_TRANSFER: "School Transfer",
  BOTH: "Shift & Transfer",
};

function statusBadge(status: string) {
  if (status === "APPROVED") {
    return (
      <Badge className="bg-emerald-50 text-emerald-800 border-emerald-200 gap-1 text-[11px]">
        <CheckCircle2 className="size-3" /> Confirmed
      </Badge>
    );
  }
  if (status === "DENIED") {
    return (
      <Badge className="bg-rose-50 text-rose-800 border-rose-200 gap-1 text-[11px]">
        <XCircle className="size-3" /> Declined
      </Badge>
    );
  }
  if (status === "CANCELLED") {
    return (
      <Badge variant="outline" className="text-muted-foreground text-[11px]">
        Withdrawn
      </Badge>
    );
  }
  return (
    <Badge className="bg-amber-50 text-amber-900 border-amber-300 gap-1 text-[11px]">
      <Clock className="size-3" /> Awaiting Grantor
    </Badge>
  );
}

export function AcademicChangeRequestsTab({
  items,
  loading,
  searchQuery,
  readOnly = false,
  onSelectRequest,
}: AcademicChangeRequestsTabProps) {
  const q = searchQuery.trim().toLowerCase();
  const filtered = items.filter((item) => {
    if (!q) return true;
    const name = `${item.scholar_profile?.first_name ?? ""} ${item.scholar_profile?.last_name ?? ""}`.toLowerCase();
    const course = (item.requested_course_of_study ?? item.current_course_of_study ?? "").toLowerCase();
    const school = (item.requested_school_name ?? item.current_school_name ?? "").toLowerCase();
    return name.includes(q) || course.includes(q) || school.includes(q) || item.reason.toLowerCase().includes(q);
  });

  if (loading && items.length === 0) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-24 w-full rounded-xl" />
      </div>
    );
  }

  if (filtered.length === 0) {
    return (
      <Card className="rounded-2xl border border-line bg-white shadow-2xs">
        <CardContent className="flex flex-col items-center justify-center py-12 text-center space-y-2">
          <ArrowLeftRight className="size-8 text-muted-foreground/50" />
          <p className="text-sm font-semibold text-navy">No program shift or school transfer requests</p>
          <p className="text-xs text-muted-foreground max-w-md">
            {readOnly
              ? "When scholars send a program shift or school transfer request to the Grantor, you are automatically CC'd here."
              : "Scholar requests to shift programs or transfer schools will appear here for Grantor confirmation."}
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {filtered.map((req) => {
        const scholarName =
          `${req.scholar_profile?.first_name ?? ""} ${req.scholar_profile?.last_name ?? ""}`.trim() || "Scholar";
        const currentSummary = [req.current_course_of_study || "—", req.current_school_name || "—"].join(" · ");
        const requestedSummary = [
          req.requested_course_of_study ? `Program: ${req.requested_course_of_study}` : null,
          req.requested_school_name ? `School: ${req.requested_school_name}` : null,
        ]
          .filter(Boolean)
          .join(" · ");

        return (
          <Card
            key={req.request_id}
            className="rounded-2xl border border-line bg-white shadow-2xs hover:border-navy/30 transition-colors"
          >
            <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-sm text-navy">{scholarName}</span>
                  <Badge variant="outline" className="text-[10px] font-semibold">
                    {CHANGE_LABEL[req.change_type] ?? req.change_type}
                  </Badge>
                  {statusBadge(req.status)}
                  {req.supporting_document && (
                    <Badge variant="secondary" className="text-[10px] gap-1">
                      <FileText className="size-3" /> Attachment
                    </Badge>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                  <GraduationCap className="size-3.5 text-navy shrink-0" />
                  <span>Current: {currentSummary}</span>
                  <span className="text-navy font-semibold">→</span>
                  <strong className="text-navy">{requestedSummary}</strong>
                </div>

                <p className="text-xs text-muted-foreground line-clamp-1">&ldquo;{req.reason}&rdquo;</p>
              </div>

              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                <span className="text-[11px] text-muted-foreground">
                  {new Date(req.created_at).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant={req.status === "PENDING_GRANTOR" && !readOnly ? "default" : "outline"}
                  onClick={() => onSelectRequest(req)}
                  className="h-8 text-xs font-semibold"
                >
                  {req.status === "PENDING_GRANTOR" && !readOnly ? "Review Request" : "View Details"}
                </Button>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
