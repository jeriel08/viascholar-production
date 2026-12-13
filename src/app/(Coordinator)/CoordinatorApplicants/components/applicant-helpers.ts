import { resolveInterviewStatusMeta } from "@/app/(Grantor)/grantMeeting/components/meeting-types";
import type { Applicant, ApplicantMeetingItem, Stage } from "@/components/Coordinatorshared";
import type { ApplicationStatus, ApplicationWithProfile } from "@/lib/api/applications";
import type { Contract } from "@/lib/api/contracts";

export type StageFilter = Stage | "all";

export type BadgeVariant = "default" | "secondary" | "outline" | "destructive";

export const STAGE_FILTERS: { value: StageFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "Submitted", label: "Submitted" },
  { value: "Under review", label: "Under review" },
  { value: "Interview", label: "Interview" },
  { value: "Endorsed", label: "Endorsed" },
  { value: "Accepted", label: "Accepted" },
  { value: "Rejected", label: "Rejected" },
];

export function getStageVariant(stage: Stage): BadgeVariant {
  switch (stage) {
    case "Accepted":
      return "default";
    case "Interview":
      return "secondary";
    case "Endorsed":
      return "secondary";
    case "Under review":
      return "outline";
    case "Rejected":
      return "destructive";
    default:
      return "outline";
  }
}

export function matchesQuery(a: Applicant, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (q === "") return true;
  return (
    a.name.toLowerCase().includes(q) ||
    a.course.toLowerCase().includes(q) ||
    a.track.toLowerCase().includes(q) ||
    a.stage.toLowerCase().includes(q) ||
    a.year.toLowerCase().includes(q) ||
    a.applied.toLowerCase().includes(q) ||
    (a.gwa !== null && String(a.gwa).includes(q))
  );
}

export function getStageCount(list: Applicant[], filter: StageFilter): number {
  if (filter === "all") return list.length;
  return list.filter((a) => a.stage === filter).length;
}

// ============================================================
// BACKEND MAPPING (GET /applications → Applicant row)
// ============================================================
// Backend stage is a free-text label (e.g. "Submitted", "Under Review");
// normalize it onto the frontend Stage union.

export function normalizeStage(raw: string): Stage {
  const s = raw.trim().toLowerCase();
  if (s === "under review" || s === "under_review") return "Under review";
  if (s.includes("interview")) return "Interview";
  if (s === "endorsed to grantor" || s === "endorsed") return "Endorsed";
  if (s === "accepted" || s === "approved") return "Accepted";
  if (s === "rejected") return "Rejected";
  // Written by PATCH /documents/:id/verify when a coordinator confirms a
  // document — the application is under review either way.
  if (s === "document verification complete" || s === "flagged for review") return "Under review";
  return "Submitted";
}

// The Stage column must never contradict the authoritative backend status:
// status and stage are written independently (approvals, interview
// scheduling, and verification each write their own stage label), so a
// terminal status always wins over a stale label.
export function resolveDisplayStage(status: ApplicationStatus, stage: string): Stage {
  if (status === "APPROVED") return "Accepted";
  if (status === "REJECTED") return "Rejected";
  return normalizeStage(stage);
}

// College TORs use a 1.0–5.0 scale while Form 138 uses percent — only append
// % for percent-scale values so "1.25" never renders as "1.25%".
export function formatGwa(gwa: number): string {
  return gwa > 5 ? `${gwa}%` : `${gwa}`;
}

export function gwaSourceTitle(source?: "confirmed" | "verified" | null): string | undefined {
  if (source === "confirmed") return "Student-confirmed average";
  if (source === "verified") return "Verified grade report";
  return undefined;
}

export function formatYearLevel(level?: number | null): string {
  if (level === 1) return "1st year";
  if (level === 2) return "2nd year";
  if (level === 3) return "3rd year";
  if (level === 4) return "4th year";
  if (level === 5) return "5th year";
  if (level === 6) return "6th year";
  if (level === 7) return "Masteral";
  if (level === 8) return "Doctoral";
  if (typeof level === "number") return `${level}th year`;
  return "—";
}

export function formatAppliedDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function formatInterviewDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatInterviewDateRange(iso: string, durationMinutes?: number | null): string {
  const start = new Date(iso);
  if (Number.isNaN(start.getTime())) return iso;
  const safeDuration =
    typeof durationMinutes === "number" && Number.isFinite(durationMinutes) && durationMinutes > 0
      ? durationMinutes
      : 45;
  const end = new Date(start.getTime() + safeDuration * 60_000);
  const dateStr = start.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const startTime = start.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  const endTime = end.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return `${dateStr} · ${startTime} – ${endTime}`;
}

// Warning when endorsing/approving before any interview happened, mirroring
// the reject-confirm pattern. Null means a past interview exists — proceed.
export function acceptWarning(
  hasInterview: boolean | undefined,
  interviewAt?: string | null,
  meetingStatus?: string | null,
): string | null {
  const statusUpper = (meetingStatus ?? "").toUpperCase();
  if (statusUpper === "COMPLETED") return null;
  if (statusUpper === "NO_SHOW") return "The scheduled interview was marked as a no-show.";
  if (statusUpper === "CANCELLED") return "The scheduled interview was cancelled.";
  if (!hasInterview) return "No interview has been scheduled for this applicant yet.";
  const d = interviewAt ? new Date(interviewAt) : null;
  if (d && !Number.isNaN(d.getTime()) && d.getTime() > Date.now()) {
    return `The interview is scheduled for ${formatInterviewDateTime(interviewAt as string)}, which hasn't happened yet.`;
  }
  return null;
}

export type ScheduleButtonLabel =
  | "Schedule meeting"
  | "Reschedule meeting"
  | "Schedule Grantor Interview"
  | "Reschedule Grantor Interview"
  | "Schedule New Interview";

export function getActiveApplicantMeetings(applicant: Applicant): ApplicantMeetingItem[] {
  if (applicant.meetings && applicant.meetings.length > 0) {
    return applicant.meetings.filter((m) => (m.status ?? "").toUpperCase() !== "CANCELLED");
  }
  if (applicant.hasInterview && applicant.interviewAt) {
    return [
      {
        id: 0,
        title: "Scholarship Interview",
        status: applicant.meetingStatus ?? "SCHEDULED",
        scheduledAt: applicant.interviewAt,
        durationMinutes: applicant.meetingDurationMinutes ?? 45,
        notes: applicant.meetingNotes ?? null,
        conductedBy: null,
        conductedByRole: null,
      },
    ];
  }
  return [];
}

export function getApplicantScheduleAction(
  applicant: Applicant | null,
  viewerRole: "COORDINATOR" | "GRANTOR" = "COORDINATOR",
): {
  allowed: boolean;
  label: ScheduleButtonLabel;
  mode: "schedule" | "reschedule";
  targetMeetingId?: number;
} {
  if (!applicant) {
    return { allowed: false, label: "Schedule meeting", mode: "schedule" };
  }

  const allMeetings = getActiveApplicantMeetings(applicant);
  if (viewerRole === "GRANTOR") {
    const grantorMeetings = allMeetings.filter((m) => {
      const role = (m.conductedByRole ?? "").toUpperCase();
      return role === "GRANTOR" || role === "ADMIN";
    });
    const latest = grantorMeetings[0];
    if (!latest) {
      return { allowed: true, label: "Schedule Grantor Interview", mode: "schedule" };
    }
    const meta = resolveInterviewStatusMeta({
      interviewAt: latest.scheduledAt,
      durationMinutes: latest.durationMinutes,
      rawStatus: latest.status,
    });
    if (meta.label === "Completed" || meta.label === "Session ended") {
      return { allowed: false, label: "Reschedule Grantor Interview", mode: "reschedule" };
    }
    if (meta.label === "No-Show") {
      return { allowed: true, label: "Schedule New Interview", mode: "schedule" };
    }
    return {
      allowed: true,
      label: "Reschedule Grantor Interview",
      mode: "reschedule",
      targetMeetingId: latest.id > 0 ? latest.id : undefined,
    };
  }

  const coordinatorMeetings = allMeetings.filter((m) => (m.conductedByRole ?? "").toUpperCase() !== "GRANTOR");
  const latest = coordinatorMeetings[0];
  if (!latest) {
    return { allowed: true, label: "Schedule meeting", mode: "schedule" };
  }
  const meta = resolveInterviewStatusMeta({
    interviewAt: latest.scheduledAt,
    durationMinutes: latest.durationMinutes,
    rawStatus: latest.status,
  });
  if (meta.label === "Completed" || meta.label === "Session ended") {
    return { allowed: false, label: "Reschedule meeting", mode: "reschedule" };
  }
  if (meta.label === "No-Show") {
    return { allowed: true, label: "Schedule New Interview", mode: "schedule" };
  }
  return {
    allowed: true,
    label: "Reschedule meeting",
    mode: "reschedule",
    targetMeetingId: latest.id > 0 ? latest.id : undefined,
  };
}

export function getInitials(firstName?: string, lastName?: string): string {
  return `${firstName?.[0] ?? ""}${lastName?.[0] ?? ""}`.toUpperCase() || "?";
}

export function mapApplicationToApplicant(
  row: ApplicationWithProfile,
  contract?: Contract | null | unknown,
): Applicant {
  const p = row.scholar_profile;
  const firstName = p?.first_name ?? "";
  const lastName = p?.last_name ?? "";
  const name = `${firstName} ${lastName}`.trim() || `Applicant #${row.application_id}`;
  const validContract =
    contract && typeof contract === "object" && "contract_number" in contract ? (contract as Contract) : null;
  const firstContract = validContract ?? p?.contracts?.[0];
  const rawMeetings =
    row.meetings && row.meetings.length > 0 ? row.meetings : row.meeting ? [row.meeting] : [];
  const mappedMeetings: ApplicantMeetingItem[] = rawMeetings.map((m) => {
    const empName = `${m.employee?.first_name ?? ""} ${m.employee?.last_name ?? ""}`.trim();
    return {
      id: m.meeting_id,
      title: m.title ?? null,
      status: m.status ?? null,
      scheduledAt: m.scheduled_at ?? null,
      durationMinutes: m.duration_minutes ?? 45,
      meetingLink: m.meeting_link ?? null,
      notes: m.notes ?? null,
      conductedBy: empName || null,
      conductedByRole: m.employee?.user?.role ?? null,
    };
  });

  return {
    id: row.application_id,
    name,
    initials: getInitials(firstName, lastName),
    course: p?.course_of_study?.trim() || "—",
    year: formatYearLevel(p?.current_year_level),
    track: p?.scholarship_track?.trim() || "—",
    gwa: row.general_average !== null ? Number(row.general_average) : null,
    gwaSource: row.general_average_source,
    hasInterview: row.interview_at != null || mappedMeetings.length > 0,
    interviewAt: row.interview_at ?? mappedMeetings[0]?.scheduledAt ?? null,
    meetingStatus: row.meeting?.status ?? mappedMeetings[0]?.status ?? null,
    meetingDurationMinutes: row.meeting?.duration_minutes ?? mappedMeetings[0]?.durationMinutes ?? 45,
    meetingNotes: row.meeting?.notes ?? mappedMeetings[0]?.notes ?? null,
    meetings: mappedMeetings,
    profileId: p?.profile_id ?? null,
    applied: formatAppliedDate(row.submitted_at),
    stage: resolveDisplayStage(row.status, row.stage),
    studentNumber: p?.student_number ?? null,
    studentAddress: p?.student_address ?? null,
    phoneNumber: p?.phone_number ?? null,
    schoolName: p?.school_name ?? null,
    schoolAddress: p?.school_address ?? null,
    relativeEmployee: p?.relative_employee ?? null,
    documentsCount: p?._count?.documents ?? 0,
    hasContract:
      Boolean(firstContract) ||
      Boolean(p?.contracts && p.contracts.length > 0) ||
      Boolean(p?._count?.contracts && p._count.contracts > 0),
    contractStatus: firstContract?.status ?? p?.contracts?.[0]?.status ?? null,
    contractNumber: firstContract?.contract_number ?? p?.contracts?.[0]?.contract_number ?? null,
    contractId: firstContract?.contract_id ?? p?.contracts?.[0]?.contract_id ?? null,
    contractDocumentUrl: validContract ? validContract.signed_document_url || validContract.document_url || null : null,
  };
}

// Stage → PATCH /applications/:id/stage payload. Note: the backend only lets
// ADMIN/GRANTOR approve or reject — a coordinator "accept" is an endorsement
// (UNDER_REVIEW + label) that escalates the application to the grantor.
export function stageToUpdatePayload(
  stage: Stage,
  rejectionReason?: string,
): { status: ApplicationStatus; stage: string; rejection_reason?: string } {
  switch (stage) {
    case "Accepted":
      return { status: "APPROVED", stage: "Accepted" };
    case "Endorsed":
      return { status: "UNDER_REVIEW", stage: "Endorsed to Grantor" };
    case "Rejected":
      return { status: "REJECTED", stage: "Rejected", rejection_reason: rejectionReason };
    case "Interview":
      return { status: "UNDER_REVIEW", stage: "Interview" };
    case "Under review":
      return { status: "UNDER_REVIEW", stage: "Under review" };
    default:
      return { status: "PENDING", stage: "Submitted" };
  }
}
