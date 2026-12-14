import { apiDelete, apiGet, apiPatch, apiPost } from "../api";
import type { AcademicTermSettings } from "./settings";

const B = "/api/proxy/deadlines";

export type DeadlineRequirementType = "ENROLLMENT" | "GRADES";

export type DeadlineComplianceStatus =
  | "SUBMITTED"
  | "CURRENTLY_ENROLLED"
  | "ON_HOLD"
  | "NEEDS_ACTION"
  | "UPCOMING"
  | "NOT_SUBMITTED"
  | "OVERDUE"
  | "EXEMPT"
  | "NOT_APPLICABLE";

export type DeadlineLockReason =
  | "APPEAL_REQUIRED"
  | "APPEAL_PENDING"
  | "DISCONTINUED"
  | "ACADEMIC_SHIFT_IN_PROGRESS"
  | "SHIFT_REQUEST_PENDING"
  | "BASELINE_PENDING";

export interface DeadlineLockInfo {
  reason: DeadlineLockReason;
  label: string;
  detail: string;
}

export interface DeadlineSummaryStats {
  total_in_scope: number;
  covered_count: number;
  submitted_count: number;
  submitted_late_count?: number;
  currently_enrolled_count: number;
  on_hold_count?: number;
  pending_audit_count?: number;
  verified_ready_count?: number;
  endorsed_count?: number;
  verified_total_amount?: number;
  missing_count: number;
  overdue_count: number;
  needs_action_count: number;
  stalled_revisions_count?: number;
  upcoming_count: number;
  exempt_count: number;
  not_applicable_count: number;
  contacted_count: number;
}

export interface SubmissionDeadline {
  deadline_id: number;
  requirement_type: DeadlineRequirementType;
  academic_year: string;
  semester: string;
  school_id: number | null;
  school?: {
    school_id: number;
    school_name: string;
    school_code?: string | null;
  } | null;
  due_date: string;
  grace_period_days: number;
  is_optional_term: boolean;
  title?: string | null;
  instructions?: string | null;
  is_active: boolean;
  created_by_user_id?: number | null;
  created_by_name?: string | null;
  created_at: string;
  updated_at: string;
  summary?: DeadlineSummaryStats;
}

export interface CreateDeadlineInput {
  requirement_type: DeadlineRequirementType;
  academic_year: string;
  semester: string;
  due_date: string;
  school_id?: number | null;
  grace_period_days?: number;
  is_optional_term?: boolean;
  title?: string;
  instructions?: string;
  notify_scholars?: boolean;
}

export interface UpdateDeadlineInput {
  due_date?: string;
  school_id?: number | null;
  grace_period_days?: number;
  is_optional_term?: boolean;
  title?: string;
  instructions?: string;
  is_active?: boolean;
}

export interface DeadlineFollowUpSummary {
  follow_up_id: number;
  channels: string[];
  conversation_id: number | null;
  message_text: string;
  sent_by_name: string;
  is_automated?: boolean;
  auto_milestone?: string | null;
  created_at: string;
}

export interface DeadlineRevisionInfo {
  requested_at: string | null;
  days_since_requested: number;
  window_days: number;
  revision_due_date: string | null;
  days_remaining: number;
  days_overdue: number;
  is_stalled: boolean;
  requested_after_deadline: boolean;
}

export type DeadlineSubmissionStage =
  | "PENDING_AUDIT"
  | "VERIFIED_READY"
  | "ENDORSED"
  | "NEEDS_REVISION"
  | "REJECTED";

export interface DeadlineSubmissionInfo {
  kind: "ENROLLMENT" | "GRADES";
  enrollment_id?: number | null;
  grade_report_id?: number | null;
  grade_document_id?: number | null;
  raw_status: string;
  review_stage: DeadlineSubmissionStage;
  total_assessment?: number | null;
  total_units?: number | null;
  audit_flags_count?: number;
  submitted_at?: string | null;
  is_late?: boolean;
  days_late?: number;
}

export interface DeadlineComplianceItem {
  row_key: string;
  deadline_id: number;
  requirement_type: DeadlineRequirementType;
  requirement_label: string;
  is_school_override: boolean;
  due_date: string;
  effective_due_date: string;
  grace_period_days: number;
  status: DeadlineComplianceStatus;
  status_detail: string;
  days_remaining: number;
  days_overdue: number;
  is_late?: boolean;
  days_late?: number;
  lock?: DeadlineLockInfo | null;
  revision?: DeadlineRevisionInfo | null;
  submission?: DeadlineSubmissionInfo | null;
  scholar: {
    profile_id: number;
    user_id: number;
    name: string;
    email: string;
    phone_number?: string | null;
    student_number?: string | null;
    course_of_study?: string | null;
    year_level?: number | null;
    school_id?: number | null;
    school_name: string;
  };
  exemption?: {
    reason?: string | null;
    created_at: string;
  } | null;
  follow_up_count: number;
  last_follow_up?: DeadlineFollowUpSummary | null;
}

export interface DeadlineComplianceResponse {
  academic_year: string;
  semester: string;
  available_academic_years?: string[];
  active_term: AcademicTermSettings;
  deadlines: SubmissionDeadline[];
  summary: {
    total_scholars: number;
    total_entries: number;
    submitted_count: number;
    submitted_late_count?: number;
    currently_enrolled_count?: number;
    on_hold_count?: number;
    pending_audit_count?: number;
    verified_ready_count?: number;
    endorsed_count?: number;
    verified_total_amount?: number;
    missing_count: number;
    overdue_count: number;
    needs_action_count: number;
    stalled_revisions_count?: number;
    upcoming_count: number;
    exempt_count: number;
    not_applicable_count: number;
    contacted_count: number;
  };
  items: DeadlineComplianceItem[];
}

export interface DeadlineDetailComplianceResponse {
  deadline: SubmissionDeadline;
  overridden_schools: Array<{
    deadline_id: number;
    school_id: number;
    school_name: string;
  }>;
  summary: DeadlineSummaryStats;
  items: DeadlineComplianceItem[];
}

export interface ScholarMyDeadlineItem {
  deadline_id: number;
  requirement_type: DeadlineRequirementType;
  requirement_label: string;
  action_path: string;
  academic_year: string;
  semester: string;
  due_date: string;
  effective_due_date: string;
  grace_period_days: number;
  is_optional_term: boolean;
  title?: string | null;
  instructions?: string | null;
  status: DeadlineComplianceStatus;
  status_detail: string;
  days_remaining: number;
  days_overdue: number;
  is_late?: boolean;
  days_late?: number;
  lock?: DeadlineLockInfo | null;
  revision?: DeadlineRevisionInfo | null;
  submission?: DeadlineSubmissionInfo | null;
}

export interface ScheduledReminderRunResponse {
  ran_at: string;
  evaluated_deadlines: number;
  sent_count: number;
  skipped_dedup_count: number;
  breakdown: {
    BEFORE_3D: number;
    DUE_TODAY: number;
    AFTER_GRACE_1D: number;
    STALLED_REVISION: number;
  };
}

export interface ScholarMyDeadlinesResponse {
  academic_year: string;
  semester: string;
  deadlines: ScholarMyDeadlineItem[];
}

export function listDeadlines(params?: {
  academic_year?: string;
  semester?: string;
  requirement_type?: string;
  only_active?: boolean;
  include_summary?: boolean;
}) {
  const qs = new URLSearchParams();
  if (params?.academic_year) qs.set("academic_year", params.academic_year);
  if (params?.semester) qs.set("semester", params.semester);
  if (params?.requirement_type) qs.set("requirement_type", params.requirement_type);
  if (params?.only_active) qs.set("only_active", "true");
  if (params?.include_summary) qs.set("include_summary", "true");
  const str = qs.toString();
  return apiGet<SubmissionDeadline[]>(`${B}${str ? `?${str}` : ""}`);
}

export function createDeadline(data: CreateDeadlineInput) {
  return apiPost<SubmissionDeadline>(B, data);
}

export function updateDeadline(id: number, data: UpdateDeadlineInput) {
  return apiPatch<SubmissionDeadline>(`${B}/${id}`, data);
}

export function deleteDeadline(id: number) {
  return apiDelete<{ message: string; deadline_id: number }>(`${B}/${id}`);
}

export function getDeadlineCompliance(params?: {
  academic_year?: string;
  semester?: string;
  requirement_type?: string;
  status?: string;
  school_id?: number;
  search?: string;
}) {
  const qs = new URLSearchParams();
  if (params?.academic_year) qs.set("academic_year", params.academic_year);
  if (params?.semester) qs.set("semester", params.semester);
  if (params?.requirement_type && params.requirement_type !== "ALL") {
    qs.set("requirement_type", params.requirement_type);
  }
  if (params?.status && params.status !== "ALL") qs.set("status", params.status);
  if (params?.school_id) qs.set("school_id", String(params.school_id));
  if (params?.search) qs.set("search", params.search);
  const str = qs.toString();
  return apiGet<DeadlineComplianceResponse>(`${B}/compliance${str ? `?${str}` : ""}`);
}

export function getDeadlineDetailCompliance(
  deadlineId: number,
  params?: {
    status?: string;
    school_id?: number;
    search?: string;
  },
) {
  const qs = new URLSearchParams();
  if (params?.status && params.status !== "ALL") qs.set("status", params.status);
  if (params?.school_id) qs.set("school_id", String(params.school_id));
  if (params?.search) qs.set("search", params.search);
  const str = qs.toString();
  return apiGet<DeadlineDetailComplianceResponse>(`${B}/${deadlineId}/compliance${str ? `?${str}` : ""}`);
}

export function sendDeadlineFollowUp(data: {
  deadline_id: number;
  scholar_profile_ids: number[];
  message: string;
  send_chat?: boolean;
  send_email?: boolean;
  send_notification?: boolean;
}) {
  return apiPost<{
    message: string;
    sent_count: number;
    results: Array<{
      scholar_profile_id: number;
      channels: string[];
      conversation_id: number | null;
      follow_up_id: number;
    }>;
  }>(`${B}/follow-up`, data);
}

export function exemptScholarDeadline(data: { deadline_id: number; scholar_profile_id: number; reason?: string }) {
  return apiPost<{ exemption_id: number }>(`${B}/exemptions`, data);
}

export function removeDeadlineExemption(deadlineId: number, scholarProfileId: number) {
  return apiDelete<{ message: string }>(`${B}/exemptions/${deadlineId}/${scholarProfileId}`);
}

export function getMyDeadlines() {
  return apiGet<ScholarMyDeadlinesResponse>(`${B}/me`);
}

export function runScheduledDeadlineReminders() {
  return apiPost<ScheduledReminderRunResponse>(`${B}/reminders/run`, {});
}
