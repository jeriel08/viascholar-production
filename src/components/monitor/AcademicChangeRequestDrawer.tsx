"use client";

import { ArrowLeftRight, CheckCircle2, ExternalLink, FileText, Loader2, Mail, X, XCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import { type AcademicChangeRequest, reviewAcademicChangeRequest } from "@/lib/api/baseline";

interface AcademicChangeRequestDrawerProps {
  request: AcademicChangeRequest | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  readOnly?: boolean;
  onReviewed: () => void;
}

const CHANGE_LABEL: Record<string, string> = {
  PROGRAM_SHIFT: "Program Shift",
  SCHOOL_TRANSFER: "School Transfer",
  BOTH: "Program Shift & School Transfer",
};

export function AcademicChangeRequestDrawer({
  request,
  open,
  onOpenChange,
  readOnly = false,
  onReviewed,
}: AcademicChangeRequestDrawerProps) {
  const [decisionNotes, setDecisionNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!request) return null;

  const scholarName =
    `${request.scholar_profile?.first_name ?? ""} ${request.scholar_profile?.last_name ?? ""}`.trim() || "Scholar";
  const isPending = request.status === "PENDING_GRANTOR";

  const rawDocUrl = request.supporting_document?.file_url;
  const docUrl =
    rawDocUrl && (rawDocUrl.startsWith("http://") || rawDocUrl.startsWith("https://") || rawDocUrl.startsWith("blob:"))
      ? rawDocUrl
      : null;

  const handleOpenChange = (nextOpen: boolean) => {
    if (submitting) return;
    if (!nextOpen) {
      setDecisionNotes("");
    }
    onOpenChange(nextOpen);
  };

  async function handleDecision(decision: "APPROVED" | "DENIED") {
    if (!request || submitting) return;
    setSubmitting(true);
    try {
      await reviewAcademicChangeRequest(request.request_id, decision, decisionNotes);
      toast.success(
        decision === "APPROVED"
          ? `${scholarName}'s request confirmed! Scholar and Coordinator have been notified.`
          : `Request declined. ${scholarName} and Coordinator have been notified.`,
      );
      setDecisionNotes("");
      onOpenChange(false);
      onReviewed();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to submit decision.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent side="right" className="w-full max-w-xl! bg-slate-50 p-0 gap-0" showCloseButton={false}>
        <div className="bg-white px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#0a4f42] text-white shadow-xs">
              <ArrowLeftRight className="size-4.5" />
            </span>
            <div className="min-w-0">
              <SheetTitle className="text-base font-bold text-slate-900">
                {CHANGE_LABEL[request.change_type] ?? "Academic Change Request"}
              </SheetTitle>
              <SheetDescription className="text-xs text-slate-500 truncate">
                {scholarName}
                {request.scholar_profile?.student_number ? ` · ${request.scholar_profile.student_number}` : ""}
                {request.scholar_profile?.user?.email ? ` · ${request.scholar_profile.user.email}` : ""}
              </SheetDescription>
            </div>
          </div>

          <SheetClose asChild>
            <button
              type="button"
              disabled={submitting}
              aria-label="Close request details"
              className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
            >
              <X className="size-5" />
            </button>
          </SheetClose>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {/* Routing Notice */}
          <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-white px-4 py-3 text-xs">
            <span className="flex items-center gap-2 text-muted-foreground">
              <Mail className="size-4 text-navy shrink-0" />
              <span>
                Addressed to <strong className="text-navy">Grantor</strong> · CC:{" "}
                <strong className="text-navy">Scholarship Coordinator</strong>
              </span>
            </span>
            <Badge
              variant="outline"
              className={
                request.status === "APPROVED"
                  ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                  : request.status === "DENIED"
                    ? "border-rose-300 bg-rose-50 text-rose-800"
                    : "border-amber-300 bg-amber-50 text-amber-900"
              }
            >
              {request.status.replace("_", " ")}
            </Badge>
          </div>

          {/* Current vs Requested Comparison */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl border border-border bg-white p-4 space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Current Setup</p>
              <p className="text-sm font-semibold text-navy">{request.current_course_of_study || "Not assigned"}</p>
              <p className="text-xs text-muted-foreground">{request.current_school_name || "No school assigned"}</p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">Requested Change</p>
              <p className="text-sm font-bold text-emerald-950">
                {request.requested_course_of_study || request.current_course_of_study || "Unchanged Program"}
              </p>
              <p className="text-xs text-emerald-900">
                {request.requested_school_name || request.current_school_name || "Unchanged School"}
              </p>
            </div>
          </div>

          {(request.effective_academic_year || request.effective_semester) && (
            <div className="rounded-xl border border-border bg-white px-4 py-3 text-xs text-muted-foreground">
              Effective Target Term:{" "}
              <strong className="text-navy">
                {[
                  request.effective_academic_year ? `A.Y. ${request.effective_academic_year}` : null,
                  request.effective_semester,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </strong>
            </div>
          )}

          {/* Scholar Explanation */}
          <div className="rounded-xl border border-border bg-white p-4 space-y-1.5">
            <p className="text-xs font-bold text-navy">Scholar Message / Reason</p>
            <p className="text-xs leading-relaxed text-slate-700 whitespace-pre-wrap">{request.reason}</p>
          </div>

          {/* Optional Attachment */}
          {request.supporting_document && (
            <div className="rounded-xl border border-border bg-white p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <FileText className="size-4 text-navy shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-navy truncate">{request.supporting_document.file_name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {request.supporting_document.file_size || "Document attachment"}
                  </p>
                </div>
              </div>
              {docUrl && (
                <a
                  href={docUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-navy hover:bg-tint shrink-0"
                >
                  View <ExternalLink className="size-3.5" />
                </a>
              )}
            </div>
          )}

          {/* Decision Notes / Grantor Confirmation */}
          {request.status !== "PENDING_GRANTOR" ? (
            <div className="rounded-xl border border-border bg-white p-4 space-y-1 text-xs">
              <p className="font-bold text-navy">
                Decision: {request.status}
                {request.reviewed_at
                  ? ` on ${new Date(request.reviewed_at).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}`
                  : ""}
              </p>
              {request.decision_notes && <p className="text-muted-foreground">Notes: {request.decision_notes}</p>}
            </div>
          ) : readOnly ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900 leading-relaxed">
              You are copied (<strong>CC</strong>) on this request for visibility. Confirmation is handled by the{" "}
              <strong>Grantor</strong>. Once confirmed, the scholar&apos;s prospectus unlocks so they can submit their
              updated curriculum for your baseline audit.
            </div>
          ) : (
            <div className="rounded-xl border border-border bg-white p-4 space-y-2">
              <label htmlFor="grantor-shift-notes" className="text-xs font-bold text-navy block">
                Grantor Confirmation Notes (Optional)
              </label>
              <Textarea
                id="grantor-shift-notes"
                rows={3}
                maxLength={1500}
                placeholder="Add confirmation remarks or conditions (sent to scholar & CC'd to Coordinator)..."
                value={decisionNotes}
                onChange={(e) => setDecisionNotes(e.target.value)}
                disabled={submitting}
                className="text-xs"
              />
            </div>
          )}
        </div>

        {/* Footer Actions */}
        {!readOnly && isPending && (
          <div className="shrink-0 border-t border-slate-200 bg-white px-6 py-3.5 flex flex-wrap justify-end gap-2.5">
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={() => void handleDecision("DENIED")}
              className="h-10 border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800 text-xs font-semibold gap-1.5"
            >
              <XCircle className="size-4" />
              Decline Request
            </Button>
            <Button
              type="button"
              disabled={submitting}
              onClick={() => void handleDecision("APPROVED")}
              className="h-10 bg-[#0a4f42] hover:bg-[#083c32] text-white text-xs font-semibold px-5 gap-1.5"
            >
              {submitting ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
              Confirm &amp; Approve Change
            </Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
