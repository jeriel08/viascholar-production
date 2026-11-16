"use client";

import { CheckCircle2, Clock, FileText, Loader2, XCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { type AcademicChangeRequest, cancelAcademicChangeRequest } from "@/lib/api/baseline";

interface AcademicChangeStatusBannerProps {
  latestRequest: AcademicChangeRequest | null;
  baselineStatus: string;
  isFrozen: boolean;
  onUpdated: () => void;
}

function formatTargetSummary(req: AcademicChangeRequest): string {
  return [
    req.requested_course_of_study ? `Program: ${req.requested_course_of_study}` : null,
    req.requested_school_name ? `School: ${req.requested_school_name}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function AcademicChangeStatusBanner({
  latestRequest,
  baselineStatus,
  isFrozen,
  onUpdated,
}: AcademicChangeStatusBannerProps) {
  const [cancelling, setCancelling] = useState(false);

  if (!latestRequest || latestRequest.status === "CANCELLED") return null;

  // Hide historical approved banner once the scholar has uploaded & locked the new baseline
  if (latestRequest.status === "APPROVED" && isFrozen) return null;

  const targetSummary = formatTargetSummary(latestRequest);

  async function handleCancel() {
    if (!latestRequest || cancelling) return;
    setCancelling(true);
    try {
      await cancelAcademicChangeRequest(latestRequest.request_id);
      toast.success("Program / school change request withdrawn.");
      onUpdated();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to withdraw request.");
    } finally {
      setCancelling(false);
    }
  }

  if (latestRequest.status === "PENDING_GRANTOR") {
    return (
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50/80 p-4 text-xs">
        <div className="flex items-start gap-2.5 min-w-0">
          <Clock className="size-4 text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-amber-950 text-sm">
                Academic Change Request Pending Grantor Confirmation
              </span>
              <Badge variant="outline" className="border-amber-400 bg-white text-amber-900 text-[10px]">
                CC: Scholarship Coordinator
              </Badge>
            </div>
            <p className="text-amber-900">
              Requested <strong>{targetSummary}</strong>
              {latestRequest.effective_academic_year
                ? ` (Effective A.Y. ${latestRequest.effective_academic_year}${latestRequest.effective_semester ? ` · ${latestRequest.effective_semester}` : ""})`
                : ""}
            </p>
            <p className="text-amber-800/90 line-clamp-2">&ldquo;{latestRequest.reason}&rdquo;</p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={cancelling}
          onClick={() => void handleCancel()}
          className="h-8 border-amber-300 bg-white text-amber-900 hover:bg-amber-100 text-xs shrink-0 self-start sm:self-center"
        >
          {cancelling ? (
            <>
              <Loader2 className="size-3.5 animate-spin mr-1" /> Withdrawing...
            </>
          ) : (
            "Withdraw Request"
          )}
        </Button>
      </div>
    );
  }

  if (latestRequest.status === "APPROVED") {
    return (
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-emerald-300 bg-emerald-50/80 p-4 text-xs">
        <div className="flex items-start gap-2.5 min-w-0">
          <CheckCircle2 className="size-4 text-emerald-700 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <span className="font-bold text-emerald-950 text-sm">
              Change Request Confirmed by Grantor ({targetSummary})
            </span>
            <p className="text-emerald-900 leading-relaxed">
              {baselineStatus === "PENDING_COORDINATOR_REVIEW"
                ? "Your updated prospectus has been submitted and is currently under Coordinator baseline review."
                : "Your prospectus has been unlocked. Upload your updated program prospectus below and submit it for Coordinator verification."}
            </p>
            {latestRequest.decision_notes && (
              <p className="text-emerald-800 italic">Grantor notes: &ldquo;{latestRequest.decision_notes}&rdquo;</p>
            )}
          </div>
        </div>
        {latestRequest.supporting_document?.file_url && (
          <a
            href={latestRequest.supporting_document.file_url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-emerald-800 hover:underline shrink-0"
          >
            <FileText className="size-3.5" /> Attachment
          </a>
        )}
      </div>
    );
  }

  // DENIED
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50/80 p-4 text-xs">
      <div className="flex items-start gap-2.5 min-w-0">
        <XCircle className="size-4 text-rose-700 shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <span className="font-bold text-rose-950 text-sm">Change Request Declined by Grantor ({targetSummary})</span>
          <p className="text-rose-900">
            {latestRequest.decision_notes
              ? `Grantor feedback: "${latestRequest.decision_notes}"`
              : "Your current academic program and school remain unchanged."}
          </p>
        </div>
      </div>
    </div>
  );
}
