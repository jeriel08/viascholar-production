export interface UIMeeting {
  id: number;
  applicationId: number | null;
  title: string;
  applicantName: string;
  scheduledAt: Date;
  durationMinutes: number;
  meetingLink: string | null;
  rawStatus: string | null;
  notes: string | null;
  // Who scheduled it — "Paolo R. · Coordinator". Null when unattributed.
  scheduledBy: string | null;
}

export function formatScheduledBy(
  firstName?: string | null,
  lastName?: string | null,
  role?: string | null,
): string | null {
  const name = `${firstName ?? ""} ${lastName ?? ""}`.trim();
  const roleLabel = role ? role.charAt(0) + role.slice(1).toLowerCase() : "";
  if (name && roleLabel) return `${name} · ${roleLabel}`;
  return name || roleLabel || null;
}

export const INTERVIEW_GRACE_MINUTES = 15;

export type MeetingStatusLabel =
  | "Live now"
  | "Grace period"
  | "Session ended"
  | "Rescheduled"
  | "Scheduled"
  | "Completed"
  | "No-Show";

export type MeetingWindowState = "upcoming" | "live" | "grace" | "expired";

export function getMeetingWindowState(m: UIMeeting, now?: Date): MeetingWindowState {
  const t = (now ?? new Date()).getTime();
  const start = m.scheduledAt.getTime();
  const end = start + m.durationMinutes * 60_000;
  const cutoff = end + INTERVIEW_GRACE_MINUTES * 60_000;
  if (t < start) return "upcoming";
  if (t <= end) return "live";
  if (t <= cutoff) return "grace";
  return "expired";
}

export function isMeetingLive(m: UIMeeting, now?: Date): boolean {
  return getMeetingWindowState(m, now) === "live";
}

export function isMeetingJoinable(m: UIMeeting, now?: Date): boolean {
  if (!m.meetingLink) return false;
  const raw = (m.rawStatus ?? "").toUpperCase();
  if (raw === "COMPLETED" || raw === "NO_SHOW" || raw === "CANCELLED") return false;
  return getMeetingWindowState(m, now) !== "expired";
}

export function getMeetingStatusLabel(m: UIMeeting, now?: Date): MeetingStatusLabel {
  const raw = (m.rawStatus ?? "").toUpperCase();
  if (raw === "COMPLETED") return "Completed";
  if (raw === "NO_SHOW") return "No-Show";
  const windowState = getMeetingWindowState(m, now);
  if (windowState === "live") return "Live now";
  if (windowState === "grace") return "Grace period";
  if (windowState === "expired") return "Session ended";
  if (raw === "RESCHEDULED") return "Rescheduled";
  return "Scheduled";
}

export function getMeetingStatusClass(label: MeetingStatusLabel | "Cancelled"): string {
  if (label === "Live now" || label === "Completed") return "border-transparent bg-good-bg text-good";
  if (label === "No-Show" || label === "Cancelled") return "border-transparent bg-red-100 text-red-700";
  if (label === "Session ended") return "border-transparent bg-muted text-muted-foreground";
  if (label === "Rescheduled") return "border-transparent bg-tint text-navy";
  return "border-transparent bg-warn-bg text-warn";
}

export function resolveInterviewStatusMeta(params: {
  interviewAt?: string | null;
  durationMinutes?: number | null;
  rawStatus?: string | null;
  rawStage?: string | null;
  now?: Date;
}): { label: MeetingStatusLabel | "Cancelled"; badgeClass: string } {
  const statusUpper = (params.rawStatus ?? "").toUpperCase();
  const stageLower = (params.rawStage ?? "").toLowerCase();

  if (statusUpper === "COMPLETED" || stageLower === "interview completed") {
    return { label: "Completed", badgeClass: getMeetingStatusClass("Completed") };
  }
  if (statusUpper === "NO_SHOW" || stageLower.includes("no-show")) {
    return { label: "No-Show", badgeClass: getMeetingStatusClass("No-Show") };
  }
  if (statusUpper === "CANCELLED" || stageLower.includes("cancel")) {
    return { label: "Cancelled", badgeClass: getMeetingStatusClass("Cancelled") };
  }

  const parsed = params.interviewAt ? new Date(params.interviewAt) : null;
  if (parsed && !Number.isNaN(parsed.getTime())) {
    const label = getMeetingStatusLabel(
      {
        id: 0,
        applicationId: null,
        title: "",
        applicantName: "",
        scheduledAt: parsed,
        durationMinutes: params.durationMinutes ?? 45,
        meetingLink: null,
        rawStatus: params.rawStatus ?? null,
        notes: null,
        scheduledBy: null,
      },
      params.now,
    );
    return { label, badgeClass: getMeetingStatusClass(label) };
  }

  const fallbackLabel: MeetingStatusLabel = statusUpper === "RESCHEDULED" ? "Rescheduled" : "Scheduled";
  return { label: fallbackLabel, badgeClass: getMeetingStatusClass(fallbackLabel) };
}

export const WEEKDAY_LABELS = [
  { key: "sun", label: "S" },
  { key: "mon", label: "M" },
  { key: "tue", label: "T" },
  { key: "wed", label: "W" },
  { key: "thu", label: "T" },
  { key: "fri", label: "F" },
  { key: "sat", label: "S" },
];

export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export const MONTH_ABBR = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const DURATION_OPTIONS = [15, 30, 45, 60, 90];
