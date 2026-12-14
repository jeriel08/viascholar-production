"use client";

import { ArrowLeftRight, CheckCircle2, Clock, Eye, FileUp, History, Lock, RefreshCw, Send } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface ProspectusHeaderProps {
  baselineStatus: string;
  isFrozen: boolean;
  totalSubjects: number;
  hasUploadedProspectus?: boolean;
  isViewingOldProspectus?: boolean;
  hasPendingChangeRequest?: boolean;
  canRequestAcademicChange?: boolean;
  onUploadProspectus: () => void;
  onPreviewProspectus: () => void;
  onOpenHistory: () => void;
  onSubmitForReview: () => void;
  onRequestAcademicChange: () => void;
  submittingReview: boolean;
}

export function ProspectusHeader({
  baselineStatus,
  isFrozen,
  totalSubjects,
  hasUploadedProspectus = false,
  isViewingOldProspectus = false,
  hasPendingChangeRequest = false,
  canRequestAcademicChange = false,
  onUploadProspectus,
  onPreviewProspectus,
  onOpenHistory,
  onSubmitForReview,
  onRequestAcademicChange,
  submittingReview,
}: ProspectusHeaderProps) {
  const getStatusBadge = () => {
    if (isFrozen || baselineStatus === "BASELINE_FROZEN") {
      return (
        <Badge className="bg-emerald-50 text-emerald-800 border-emerald-300 gap-1.5 px-3 py-1 text-xs font-semibold">
          <Lock className="size-3.5 text-emerald-700" /> Baseline Locked & Verified
        </Badge>
      );
    }
    if (baselineStatus === "PENDING_COORDINATOR_REVIEW") {
      return (
        <Badge className="bg-amber-50 text-amber-900 border-amber-300 gap-1.5 px-3 py-1 text-xs font-semibold">
          <Clock className="size-3.5 text-amber-700" /> Under Coordinator Review
        </Badge>
      );
    }
    if (baselineStatus === "PENDING_HISTORICAL_CCG") {
      return (
        <Badge className="bg-blue-50 text-blue-800 border-blue-300 gap-1.5 px-3 py-1 text-xs font-semibold">
          <Clock className="size-3.5 text-blue-700" /> Checklist Draft Ready
        </Badge>
      );
    }
    if (baselineStatus === "PENDING_SHIFT_PROSPECTUS") {
      return (
        <Badge className="bg-indigo-50 text-indigo-900 border-indigo-300 gap-1.5 px-3 py-1 text-xs font-semibold">
          <FileUp className="size-3.5 text-indigo-700" /> Shift Approved • New Prospectus Required
        </Badge>
      );
    }
    if (baselineStatus === "PENDING_PROSPECTUS") {
      return (
        <Badge className="bg-amber-50 text-amber-900 border-amber-300 gap-1.5 px-3 py-1 text-xs font-semibold">
          <FileUp className="size-3.5 text-amber-700" /> Prospectus Ingestion Pending
        </Badge>
      );
    }
    return (
      <Badge variant="outline" className="border-line text-muted-foreground gap-1.5 px-3 py-1 text-xs font-semibold">
        <Clock className="size-3.5" /> School Selection Required
      </Badge>
    );
  };

  return (
    <Card className="rounded-xl border border-line bg-white shadow-2xs">
      <CardContent className="p-3 sm:p-3.5 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-tint text-navy">
            <CheckCircle2 className="size-4 text-navy" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs sm:text-sm font-bold text-navy">Curriculum Status:</span>
              {getStatusBadge()}
            </div>
            <p className="text-[11px] text-muted-foreground mt-0.5 hidden sm:block">
              {baselineStatus === "PENDING_COORDINATOR_REVIEW" && !isFrozen
                ? "Your prospectus is awaiting Coordinator verification. You may still preview or replace it before it is locked."
                : "Verify your completed courses and submit your curriculum baseline for coordinator approval."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={onOpenHistory}
            title="Prospectus & Program History"
            aria-label="Prospectus & Program History"
            className="size-8 rounded-lg border-line text-navy hover:bg-tint"
          >
            <History className="size-4 text-navy" />
          </Button>

          {canRequestAcademicChange && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRequestAcademicChange}
              disabled={hasPendingChangeRequest}
              className="h-8 gap-1.5 rounded-lg border-line text-xs font-medium text-navy hover:bg-tint"
            >
              <ArrowLeftRight className="size-3.5 text-navy" />
              {hasPendingChangeRequest ? "Change Request Pending" : "Request Shift / Transfer"}
            </Button>
          )}

          {hasUploadedProspectus ? (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onPreviewProspectus}
                className="h-8 gap-1.5 rounded-lg border-line text-xs font-medium text-navy hover:bg-tint"
              >
                <Eye className="size-3.5 text-navy" />
                Preview Submitted Prospectus
              </Button>
              {!isFrozen && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onUploadProspectus}
                  className="h-8 gap-1.5 rounded-lg border-line text-xs font-medium text-navy hover:text-bad hover:border-bad/40 hover:bg-bad-bg/40"
                >
                  <RefreshCw className="size-3.5" />
                  Replace Prospectus
                </Button>
              )}
            </>
          ) : (
            !isFrozen && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onUploadProspectus}
                className="h-8 gap-1.5 rounded-lg border-line text-xs font-medium text-navy hover:bg-tint"
              >
                <FileUp className="size-3.5 text-navy" />
                Upload Prospectus
              </Button>
            )
          )}

          {!isFrozen &&
            totalSubjects > 0 &&
            baselineStatus !== "PENDING_COORDINATOR_REVIEW" &&
            !isViewingOldProspectus && (
              <Button
                type="button"
                size="sm"
                onClick={onSubmitForReview}
                disabled={submittingReview}
                className="h-8 gap-1.5 rounded-lg bg-navy px-3.5 text-xs font-semibold text-white shadow-xs hover:bg-navy/90"
              >
                <Send className="size-3.5 text-white" />
                {submittingReview ? "Submitting..." : "Submit for Review"}
              </Button>
            )}
        </div>
      </CardContent>
    </Card>
  );
}
