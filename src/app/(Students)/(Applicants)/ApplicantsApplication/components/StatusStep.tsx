"use client";

import {
  AlertCircle,
  ArrowRight,
  Award,
  CalendarClock,
  Clock,
  ExternalLink,
  Eye,
  FileSignature,
  FileText,
  Mail,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { formatInterviewDateRange } from "@/app/(Coordinator)/CoordinatorApplicants/components/applicant-helpers";
import { resolveInterviewStatusMeta } from "@/app/(Grantor)/grantMeeting/components/meeting-types";
import { useMinuteClock } from "@/hooks/use-minute-clock";
import type { Application } from "@/lib/api/applications";
import type { ScholarDocument } from "@/lib/api/documents";
import { DocumentReviewDialog } from "./DocumentReviewDialog";
import { appStatusMeta, docStatusMeta, formatDateTime } from "./wizard-helpers";

interface StatusStepProps {
  application: Application | null;
  documents: ScholarDocument[];
  scholarshipTrack?: string;
  currentYearLevel?: number;
  onBackToDocuments: () => void;
}

export function StatusStep({
  application,
  documents,
  scholarshipTrack,
  currentYearLevel,
  onBackToDocuments,
}: StatusStepProps) {
  const [previewDoc, setPreviewDoc] = useState<ScholarDocument | null>(null);
  const now = useMinuteClock();

  if (!application) {
    return (
      <Card className="rounded-[18px]! border-border bg-white shadow-xs">
        <CardContent className="flex flex-col items-center gap-3 px-6 py-14 text-center">
          <p className="text-base font-semibold text-navy">No application yet</p>
          <p className="text-sm text-muted-foreground">Submit your application first to track it here.</p>
        </CardContent>
      </Card>
    );
  }

  const meta = appStatusMeta(application.status);
  const isApproved = application.status === "APPROVED";
  const isRejected = application.status === "REJECTED";
  const rejectionRemarks = application.rejection_reason || application.scholar_profile?.archive_notes || null;
  const verifiedDocsCount = documents.filter((d) => d.status === "VERIFIED" || d.status === "STUDENT_CONFIRMED").length;

  const gmailInquiryUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=support@viascholar.edu&su=${encodeURIComponent(
    `Scholarship Application Inquiry - Ref #${String(application.application_id).padStart(5, "0")}`,
  )}&body=${encodeURIComponent(
    `Dear Scholarship Committee,\n\nI am writing to respectfully inquire regarding my scholarship application (Ref #${String(application.application_id).padStart(5, "0")}) for the current academic cycle.\n\nThank you for your guidance.\n\nSincerely,\nApplicant`,
  )}`;

  return (
    <div className="flex flex-col gap-5">
      {/* 1. HERO REJECTION DECISION BANNER (Top prominence when REJECTED) */}
      {isRejected && (
        <div className="relative overflow-hidden rounded-2xl border-2 border-destructive/40 bg-linear-to-br from-red-50/70 via-white to-red-50/30 p-6 shadow-md dark:from-red-950/30 dark:via-background dark:to-red-950/10">
          <div className="absolute right-0 top-0 -mt-4 -mr-4 size-32 rounded-full bg-destructive/10 blur-2xl pointer-events-none" />
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-5 relative z-10">
            <div className="flex items-start gap-4">
              <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-destructive/10 text-destructive shadow-xs ring-4 ring-destructive/10">
                <AlertCircle className="size-7" />
              </div>
              <div className="flex flex-col gap-1.5 max-w-2xl">
                <div className="flex items-center gap-2">
                  <Badge variant="destructive" className="px-2.5 py-0.5 text-xs font-semibold">
                    Company Verdict: Not Accepted
                  </Badge>
                  {application?.decision_at && (
                    <span className="text-xs text-muted-foreground">
                      Decided on {new Date(application.decision_at).toLocaleDateString()}
                    </span>
                  )}
                </div>
                <h2 className="text-xl font-bold text-navy dark:text-foreground">Application Decision: Not Selected</h2>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Thank you for applying for our scholarship program. After careful evaluation of all submissions, your
                  application was not selected for this cycle.
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row md:flex-col items-stretch sm:items-center md:items-end gap-2 shrink-0">
              <a href={gmailInquiryUrl} target="_blank" rel="noopener noreferrer" className="w-full sm:w-auto">
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  className="w-full sm:w-auto h-11 px-5 text-sm font-semibold border-border/80 text-navy gap-2"
                >
                  <Mail className="size-4" />
                  <span>Inquire via Gmail</span>
                </Button>
              </a>
            </div>
          </div>

          {/* Official Feedback / Remarks */}
          {rejectionRemarks && (
            <div className="mt-5 rounded-xl border border-destructive/20 bg-destructive/5 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-destructive mb-1">
                Evaluation Committee Remarks:
              </p>
              <p className="text-sm leading-relaxed text-foreground italic">"{rejectionRemarks}"</p>
            </div>
          )}

          <div className="mt-4 pt-3.5 border-t border-border/60 text-xs text-muted-foreground">
            <span>
              Your submitted profile remains preserved in read-only mode for your reference. Document uploads and wizard
              edits for this cycle are closed.
            </span>
          </div>
        </div>
      )}

      {/* 2. CONTRACT SIGNING NOTICE (Consistent Card style when APPROVED) */}
      {isApproved && (
        <Card className="rounded-[18px]! border-border bg-white shadow-xs">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-xs">
                  <FileSignature className="size-5" />
                </span>
                <div>
                  <CardTitle className="text-lg! text-navy">Scholarship Agreement</CardTitle>
                  <CardDescription className="text-sm!">Ready for digital review and signing</CardDescription>
                </div>
              </div>
              <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 text-xs font-semibold h-7 px-3">
                Action Required
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-emerald-500/20 bg-emerald-50/50 p-4 dark:bg-emerald-950/20">
              <div className="flex-1">
                <p className="font-semibold text-emerald-900 dark:text-emerald-300 text-sm">
                  Next Step: Review Terms & Sign Agreement
                </p>
                <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                  Congratulations! Your application has been officially accepted. Review your scholarship terms and
                  submit your digital signature to finalize your agreement and activate your scholar status.
                </p>
              </div>
              <Link href="/ApplicantsContract" className="shrink-0">
                <Button
                  type="button"
                  className="h-10 px-5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-xs gap-2 rounded-xl transition-colors"
                >
                  <span>Review & Sign Agreement</span>
                  <ArrowRight className="size-4" />
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 3. APPLICATION OVERVIEW & STATUS CARD */}
      <Card className="rounded-[18px]! border-border bg-white shadow-xs">
        <CardHeader className="pb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-lg! text-navy">Application Overview</CardTitle>
              <CardDescription className="text-sm!">
                Application Reference #{String(application.application_id).padStart(5, "0")}
              </CardDescription>
            </div>
            <Badge variant={meta.variant} className="h-7 px-3 text-xs! font-semibold">
              {meta.label}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {/* Metadata Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 rounded-xl border border-border/70 bg-muted/20 p-3.5 text-xs">
            <div>
              <span className="text-muted-foreground block mb-0.5">Submitted On</span>
              <p className="font-semibold text-foreground">{formatDateTime(application.submitted_at)}</p>
            </div>
            <div>
              <span className="text-muted-foreground block mb-0.5">Scholarship Track</span>
              <p className="font-semibold text-foreground">{scholarshipTrack || "General Track"}</p>
            </div>
            <div>
              <span className="text-muted-foreground block mb-0.5">Current Stage</span>
              <p className="font-semibold text-navy">{application.stage || "Under Review"}</p>
            </div>
            <div>
              <span className="text-muted-foreground block mb-0.5">Verified Documents</span>
              <p className="font-semibold text-foreground">
                {verifiedDocsCount} of {documents.length} verified
              </p>
            </div>
          </div>

          {/* Current Evaluation Stage Callout */}
          {(() => {
            const calloutMeta = application.interview_at
              ? resolveInterviewStatusMeta({
                  interviewAt: application.interview_at,
                  durationMinutes: application.meeting?.duration_minutes,
                  rawStatus: application.meeting?.status,
                  rawStage: application.stage,
                  now,
                })
              : null;

            return (
              <div className="flex items-start gap-3 rounded-xl border border-navy/15 bg-navy/5 p-4 text-xs">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-navy/10 text-navy mt-0.5">
                  {isApproved ? (
                    <Award className="size-4" />
                  ) : isRejected ? (
                    <AlertCircle className="size-4 text-destructive" />
                  ) : application.interview_at ? (
                    <CalendarClock className="size-4 text-navy" />
                  ) : (
                    <Clock className="size-4 text-navy" />
                  )}
                </div>
                <div className="flex-1">
                  <p className="font-semibold text-navy text-sm">
                    {isApproved
                      ? "Application Accepted & Approved"
                      : isRejected
                        ? "Application Evaluation Finished"
                        : calloutMeta?.label === "Live now"
                          ? "Interview Session Live Now"
                          : calloutMeta?.label === "Completed"
                            ? "Interview Session Completed"
                            : calloutMeta?.label === "No-Show"
                              ? "Interview Marked as No-Show"
                              : application.interview_at
                                ? "Interview Session Scheduled"
                                : "Application in Progress"}
                  </p>
                  <p className="mt-1 text-muted-foreground leading-relaxed">
                    {isApproved
                      ? "Congratulations! Your scholarship application has been officially accepted. Please proceed to review and sign your scholarship contract above."
                      : isRejected
                        ? "Your application review has concluded. The evaluation decision and committee remarks are detailed in the notice above."
                        : calloutMeta?.label === "Live now"
                          ? "Your interview room is currently open. Click Open meeting link below to join the session."
                          : calloutMeta?.label === "Completed"
                            ? "Your interview has been marked as completed. The committee is finalizing your evaluation."
                            : calloutMeta?.label === "No-Show"
                              ? "Your scheduled interview was marked as a no-show. Check the remarks below for details."
                              : application.interview_at
                                ? "An interview has been scheduled by the scholarship committee. Check the interview session details below."
                                : "Your credentials and academic records are actively being reviewed by the scholarship coordinators and grant committee."}
                  </p>
                </div>
              </div>
            );
          })()}
        </CardContent>
      </Card>

      {/* INTERVIEW SCHEDULED DETAILS */}
      {(() => {
        const rawMeetings =
          application.meetings && application.meetings.length > 0
            ? application.meetings.filter((m) => (m.status ?? "").toUpperCase() !== "CANCELLED")
            : application.interview_at
              ? [
                  {
                    meeting_id: application.meeting?.meeting_id ?? 0,
                    title: application.meeting?.title ?? "Scholarship Interview",
                    status: application.meeting?.status ?? "SCHEDULED",
                    scheduled_at: application.interview_at,
                    duration_minutes: application.meeting?.duration_minutes ?? 45,
                    meeting_link: application.interview_meeting_link ?? application.meeting?.meeting_link ?? null,
                    notes: application.meeting?.notes ?? null,
                    employee: application.meeting?.employee ?? null,
                  },
                ]
              : [];

        if (rawMeetings.length === 0) return null;

        return rawMeetings.map((mt, idx) => {
          const scheduledAt = mt.scheduled_at || application.interview_at;
          if (!scheduledAt) return null;
          const meetingLink = mt.meeting_link ?? (idx === 0 ? application.interview_meeting_link : null);
          const roleStr = (mt.employee?.user?.role ?? "").toUpperCase();
          const rolePrefix =
            roleStr === "GRANTOR" || roleStr === "ADMIN"
              ? "Grantor "
              : roleStr === "COORDINATOR"
                ? "Coordinator "
                : "";

          const interviewMeta = resolveInterviewStatusMeta({
            interviewAt: scheduledAt,
            durationMinutes: mt.duration_minutes ?? 45,
            rawStatus: mt.status,
            rawStage: application.stage,
            now,
          });
          const isInterviewCompleted = interviewMeta.label === "Completed";
          const isInterviewNoShow = interviewMeta.label === "No-Show";
          const isInterviewCancelled = interviewMeta.label === "Cancelled";
          const isPastGraceWindow = interviewMeta.label === "Session ended";
          const isInterviewLive = interviewMeta.label === "Live now";
          const canJoinRoom =
            Boolean(meetingLink) &&
            !isInterviewCompleted &&
            !isInterviewNoShow &&
            !isInterviewCancelled &&
            !isPastGraceWindow;

          return (
            <Card key={mt.meeting_id || idx} className="rounded-[18px]! border-border bg-white shadow-xs">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex size-10 shrink-0 items-center justify-center rounded-lg text-white shadow-xs ${
                        isInterviewNoShow || isInterviewCancelled
                          ? "bg-destructive"
                          : isInterviewCompleted || isInterviewLive
                            ? "bg-emerald-600"
                            : "bg-navy"
                      }`}
                    >
                      <CalendarClock className="size-5" />
                    </span>
                    <div>
                      <CardTitle className="text-lg! text-navy">
                        {isInterviewCompleted
                          ? `${rolePrefix}Interview completed`
                          : isInterviewNoShow
                            ? `${rolePrefix}Interview missed (No-Show)`
                            : isInterviewCancelled
                              ? `${rolePrefix}Interview cancelled`
                              : isInterviewLive
                                ? `${rolePrefix}Interview in progress`
                                : isPastGraceWindow
                                  ? `${rolePrefix}Interview session ended`
                                  : interviewMeta.label === "Rescheduled"
                                    ? `${rolePrefix}Interview rescheduled`
                                    : `${rolePrefix}Interview scheduled`}
                      </CardTitle>
                      <CardDescription className="text-sm!">
                        {formatInterviewDateRange(scheduledAt, mt.duration_minutes)}
                      </CardDescription>
                    </div>
                  </div>
                  <Badge variant="secondary" className={`h-6 px-2.5 text-xs! ${interviewMeta.badgeClass}`}>
                    {interviewMeta.label}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                {idx === 0 && application.provider_notes && (
                  <p className="text-sm leading-relaxed text-foreground">{application.provider_notes}</p>
                )}
                {canJoinRoom && meetingLink ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 self-start text-sm!"
                    onClick={() => window.open(meetingLink, "_blank", "noopener")}
                  >
                    <ExternalLink className="size-4" />
                    Open meeting link
                  </Button>
                ) : isInterviewNoShow ? (
                  <p className="rounded-lg border border-destructive/20 bg-destructive/5 px-3.5 py-2.5 text-xs text-destructive">
                    {mt.notes ||
                      application.reschedule_reason ||
                      "Your scheduled interview was marked as a no-show and the meeting room link has been closed."}
                  </p>
                ) : isInterviewCompleted ? (
                  <p className="rounded-lg border border-emerald-500/20 bg-emerald-50/50 px-3.5 py-2.5 text-xs text-emerald-800">
                    Your interview session has been completed. Please check your application status above for the next evaluation update.
                  </p>
                ) : !isInterviewCancelled && isPastGraceWindow ? (
                  <p className="rounded-lg border border-border bg-muted/40 px-3.5 py-2.5 text-xs text-muted-foreground">
                    This interview session has ended and the meeting room link is closed. Awaiting coordinator confirmation.
                  </p>
                ) : null}
                {idx === 0 && !isInterviewNoShow && application.reschedule_reason && (
                  <p className="text-xs text-muted-foreground">Reschedule note: {application.reschedule_reason}</p>
                )}
              </CardContent>
            </Card>
          );
        });
      })()}

      {/* 4. DOCUMENTS VERIFICATION STATUS (Only show if documents exist) */}
      {documents.length > 0 && (
        <Card className="rounded-[18px]! border-border bg-white shadow-xs">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg! text-navy">
                  {isRejected ? "Submitted Application Documents" : "Submitted Documents"} ({documents.length})
                </CardTitle>
                <CardDescription className="text-sm!">
                  {isRejected
                    ? "Archived record of all requirements submitted during this application."
                    : "Verification status and data confirmation per file."}
                </CardDescription>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <ShieldCheck className="size-4 text-good" />
                <span>{isRejected ? "Archived record" : "Securely stored"}</span>
              </div>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-2.5">
            {documents.map((doc) => {
              const dm = docStatusMeta(doc.status);
              return (
                <div
                  key={doc.document_id}
                  className="flex items-center gap-3 rounded-xl border border-border px-3.5 py-2.5 hover:bg-muted/20 transition-colors"
                >
                  <FileText className="size-4 shrink-0 text-muted-foreground" />
                  <p className="min-w-0 flex-1 truncate text-sm font-medium text-navy">{doc.document_type}</p>
                  <Badge variant={dm.variant} className="h-6 shrink-0 px-2.5 text-xs!">
                    {dm.label}
                  </Badge>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setPreviewDoc(doc)}
                    title="View document & extracted data"
                    className="text-muted-foreground hover:text-navy"
                  >
                    <Eye className="size-4" />
                  </Button>
                </div>
              );
            })}
            {!isRejected && (
              <>
                <Separator className="my-1" />
                <div>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 text-sm! text-navy"
                    onClick={onBackToDocuments}
                  >
                    Back to documents
                  </Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      <DocumentReviewDialog
        document={previewDoc}
        open={previewDoc !== null}
        onOpenChange={(open) => !open && setPreviewDoc(null)}
        currentYearLevel={currentYearLevel}
        onConfirm={async () => {
          // Read-only in StatusStep
        }}
      />
    </div>
  );
}
