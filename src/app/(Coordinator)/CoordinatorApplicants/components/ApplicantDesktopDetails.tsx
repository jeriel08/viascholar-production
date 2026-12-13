"use client";

import { CalendarClock, Eye, FileSignature } from "lucide-react";
import { resolveInterviewStatusMeta } from "@/app/(Grantor)/grantMeeting/components/meeting-types";
import type { Applicant } from "@/components/Coordinatorshared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatGwa, formatInterviewDateRange, getActiveApplicantMeetings, gwaSourceTitle } from "./applicant-helpers";

interface ApplicantDesktopDetailsProps {
  applicant: Applicant;
}

export function ApplicantDesktopDetails({ applicant }: ApplicantDesktopDetailsProps) {
  return (
    <div className="space-y-4">
      {/* Accepted / Contract Signing Stage Info */}
      {applicant.stage === "Accepted" && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/40 dark:bg-amber-950/20">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-400">
                <FileSignature className="size-5" />
              </div>
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-200">
                    Scholarship Agreement & Contract Status
                  </h4>
                  {applicant.hasContract && applicant.contractStatus === "PENDING" ? (
                    <Badge
                      variant="outline"
                      className="border-amber-400 bg-amber-100/90 text-amber-900 text-[0.65rem]! font-semibold dark:border-amber-700 dark:bg-amber-900/50 dark:text-amber-200"
                    >
                      Awaiting Student Signature
                    </Badge>
                  ) : applicant.hasContract && applicant.contractStatus === "SIGNED" ? (
                    <Badge
                      variant="outline"
                      className="border-emerald-400 bg-emerald-100/90 text-emerald-900 text-[0.65rem]! font-semibold dark:border-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-200"
                    >
                      Signed & Promoted
                    </Badge>
                  ) : (
                    <Badge
                      variant="outline"
                      className="border-slate-300 bg-slate-100 text-slate-700 text-[0.65rem]! font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    >
                      Pending Contract Issuance
                    </Badge>
                  )}
                </div>

                <p className="text-xs text-amber-900/90 dark:text-amber-200/90 leading-relaxed">
                  {applicant.hasContract && applicant.contractStatus === "PENDING" ? (
                    <>
                      This applicant has been <strong>Accepted</strong> into the scholarship program. A digital scholarship agreement
                      {applicant.contractNumber ? ` (Contract #${applicant.contractNumber})` : ""} has been generated and is awaiting the student&apos;s digital signature.
                    </>
                  ) : (
                    <>
                      This applicant has been <strong>Accepted</strong>. The scholarship contract has not yet been issued by the grantor.
                    </>
                  )}
                </p>

                <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80 leading-normal">
                  💡 <strong>Pipeline Notice:</strong> Accepted applicants remain in this list while they are in the contract signing stage. Once the student reviews and e-signs their agreement, their account will automatically graduate to active <strong>Scholar</strong> status and move to the Scholars Monitoring dashboard.
                </p>
              </div>
            </div>

            {applicant.contractDocumentUrl && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 shrink-0 gap-1.5 text-xs! font-medium bg-white hover:bg-amber-100/60 border-amber-300 text-amber-900 dark:bg-slate-900 dark:text-amber-200"
                onClick={() => window.open(applicant.contractDocumentUrl as string, "_blank")}
              >
                <Eye className="size-3.5" />
                <span>View Contract</span>
              </Button>
            )}
          </div>
        </div>
      )}
      {/* Academic & Institution Information */}
      <div className="rounded-lg border border-border/70 bg-muted/30 p-4">
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Academic & Institution Details
        </h3>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 md:grid-cols-3 text-sm">
          <div>
            <dt className="text-xs text-muted-foreground">Scholarship Track</dt>
            <dd className="font-medium text-foreground">{applicant.track || "—"}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Program</dt>
            <dd className="font-medium text-foreground">{applicant.course || "—"}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Current Year Level</dt>
            <dd className="font-medium text-foreground">{applicant.year || "—"}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">General Weighted Average (GWA)</dt>
            <dd className="font-medium tabular-nums text-foreground" title={gwaSourceTitle(applicant.gwaSource)}>
              {applicant.gwa !== null ? formatGwa(applicant.gwa) : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">School Name</dt>
            <dd className="font-medium text-foreground">{applicant.schoolName || "—"}</dd>
          </div>
          <div className="sm:col-span-2 md:col-span-1">
            <dt className="text-xs text-muted-foreground">School Address</dt>
            <dd className="font-medium text-foreground">{applicant.schoolAddress || "—"}</dd>
          </div>
        </dl>
      </div>

      {/* Personal, Contact & Affiliation Details */}
      <div className="rounded-lg border border-border/70 bg-muted/30 p-4">
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Personal, Contact & Affiliation Details
        </h3>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 text-sm">
          <div>
            <dt className="text-xs text-muted-foreground">Student Number</dt>
            <dd className="font-medium text-foreground">{applicant.studentNumber || "—"}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Phone Number</dt>
            <dd className="font-medium text-foreground">{applicant.phoneNumber || "—"}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Home Address</dt>
            <dd className="font-medium text-foreground">{applicant.studentAddress || "—"}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Relative Employed By Partner</dt>
            <dd className="font-medium text-foreground">{applicant.relativeEmployee || "None / N/A"}</dd>
          </div>
        </dl>
      </div>

      {/* Interview Stage Status Info */}
      {(applicant.stage === "Interview" || applicant.stage === "Endorsed" || applicant.hasInterview) && (() => {
        const activeMeetings = getActiveApplicantMeetings(applicant);
        if (activeMeetings.length === 0) {
          if (applicant.stage !== "Interview") return null;
          return (
            <div className="rounded-xl border border-navy/20 bg-navy/5 p-3.5 text-xs text-navy flex items-center gap-2">
              <CalendarClock className="size-4 shrink-0 text-navy" />
              <span>
                Applicant is in <strong>Interview Stage</strong> (no meeting scheduled yet)
              </span>
            </div>
          );
        }

        return (
          <div className="space-y-2">
            {activeMeetings.map((mt) => {
              const interviewMeta = resolveInterviewStatusMeta({
                interviewAt: mt.scheduledAt,
                durationMinutes: mt.durationMinutes,
                rawStatus: mt.status,
              });
              const isGrantor =
                (mt.conductedByRole ?? "").toUpperCase() === "GRANTOR" ||
                (mt.conductedByRole ?? "").toUpperCase() === "ADMIN";
              const roleTitle = isGrantor ? "Grantor Interview" : "Coordinator Interview";
              return (
                <div
                  key={mt.id || `${mt.scheduledAt}-${roleTitle}`}
                  className="rounded-xl border border-navy/20 bg-navy/5 p-3.5 text-xs text-navy flex flex-col gap-1.5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <CalendarClock className="size-4 shrink-0 text-navy" />
                      <span>
                        <span className="font-semibold">{roleTitle}:</span>{" "}
                        {mt.scheduledAt ? (
                          <strong>{formatInterviewDateRange(mt.scheduledAt, mt.durationMinutes)}</strong>
                        ) : (
                          <strong>Scheduled</strong>
                        )}
                        {mt.conductedBy && <span className="text-muted-foreground"> · by {mt.conductedBy}</span>}
                      </span>
                    </div>
                    <Badge variant="secondary" className={`shrink-0 text-[0.65rem]! ${interviewMeta.badgeClass}`}>
                      {interviewMeta.label}
                    </Badge>
                  </div>
                  {mt.notes &&
                    (interviewMeta.label === "Completed" || interviewMeta.label === "No-Show") && (
                      <p className="pl-6 text-[11px] text-muted-foreground italic">{mt.notes}</p>
                    )}
                </div>
              );
            })}
          </div>
        );
      })()}
    </div>
  );
}
