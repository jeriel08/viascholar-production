import { apiGet, apiPatch, apiPost } from "../api";

const B = "/api/auth";

export interface User {
  user_id: number;
  email: string;
  role: string;
  first_name: string;
  middle_name?: string | null;
  last_name: string;
  suffix?: string | null;
  gender?: string | null;
  is_active: boolean;
  avatar_url?: string;
  banner_url?: string;
  bio?: string;
  created_at: string;
  updated_at: string;
  scholar_profile?: {
    profile_id: number;
    first_name?: string;
    middle_name?: string | null;
    last_name?: string;
    suffix?: string | null;
    gender?: string | null;
    phone_number?: string;
    student_address?: string;
    school_address?: string;
    student_number?: string;
    course_of_study?: string;
    school_name?: string;
    current_year_level?: number;
    year_level?: number;
    scholarship_track?: string;
    relative_employee?: string;
    academic_baseline_status?: string;
    gpa?: number | string;
    grade_reports?: Array<{
      report_id: number;
      gpa: number | string;
      status: string;
    }>;
    avatar_url?: string | null;
    banner_url?: string | null;
    bio?: string | null;
    home_address?: string | null;
    school_grading_system?: {
      school_id?: number;
      school_name?: string;
      grading_scale?: string;
      passing_grade?: number;
      highest_grade?: number;
      failing_grade?: number;
      min_grade?: number;
      max_grade?: number;
      special_codes?: Record<string, string>;
    } | null;
  };
  employee?: {
    employee_id: number;
    first_name?: string;
    middle_name?: string | null;
    last_name?: string;
    suffix?: string | null;
    gender?: string | null;
    bio?: string;
    avatar_url?: string;
    banner_url?: string;
    title?: string;
    department?: string;
  };
}

export function formatPersonName(
  parts: {
    first_name?: string | null;
    middle_name?: string | null;
    last_name?: string | null;
    suffix?: string | null;
  },
  fallback = "User",
): string {
  const joined = [parts.first_name, parts.middle_name, parts.last_name, parts.suffix]
    .map((part) => (typeof part === "string" ? part.trim() : ""))
    .filter(Boolean)
    .join(" ");
  return joined || fallback;
}

export interface LoginResponse {
  user: User;
}

export interface RegisterResponse {
  user: User;
}

export interface MfaChallengeResponse {
  mfaRequired: true;
  mfaPurpose?: "REGISTER" | "LOGIN";
  accountVerificationRequired?: boolean;
  mfaToken: string;
  mfaMethod: "EMAIL_OTP" | "SMS_OTP" | "AUTHENTICATOR_APP";
  mfaDestination: string;
  emailDestination: string;
  phoneDestination: string | null;
  availableMethods: Array<"EMAIL_OTP" | "SMS_OTP" | "AUTHENTICATOR_APP">;
  remember?: boolean;
}

export function isMfaChallengeResponse(value: unknown): value is MfaChallengeResponse {
  return Boolean(
    value &&
      typeof value === "object" &&
      "mfaRequired" in value &&
      (value as { mfaRequired?: unknown }).mfaRequired === true,
  );
}

export class MfaRequiredError extends Error {
  readonly challenge: MfaChallengeResponse;

  constructor(challenge: MfaChallengeResponse) {
    super("Additional verification is required.");
    this.name = "MfaRequiredError";
    this.challenge = challenge;
  }
}

export function login(email: string, password: string, remember?: boolean) {
  return apiPost<LoginResponse | MfaChallengeResponse>(`${B}/login`, { email, password, remember });
}

export function register(data: {
  email: string;
  password: string;
  first_name: string;
  middle_name?: string;
  last_name: string;
  suffix?: string;
  gender?: string;
  phone_number: string;
}) {
  return apiPost<RegisterResponse | MfaChallengeResponse>(`${B}/register`, data);
}

export function getMe() {
  return apiGet<User>(`${B}/me`);
}

export function updateMe(data: {
  first_name?: string;
  middle_name?: string;
  last_name?: string;
  suffix?: string;
  gender?: string;
  bio?: string;
  phone_number?: string;
  student_address?: string;
  school_address?: string;
  student_number?: string;
  course_of_study?: string;
  school_name?: string;
  current_year_level?: number;
  scholarship_track?: string;
  title?: string;
  department?: string;
}) {
  return apiPatch<User>(`${B}/me`, data);
}

export function uploadAvatar(file: File) {
  const form = new FormData();
  form.append("file", file);
  return apiPost<{ avatar_url: string }>(`${B}/me/avatar`, form);
}

export function uploadBanner(file: File) {
  const form = new FormData();
  form.append("file", file);
  return apiPost<{ banner_url: string }>(`${B}/me/banner`, form);
}

export function logout() {
  return apiPost<{ ok: boolean }>(`${B}/logout`);
}

export function requestPasswordReset(email: string) {
  return apiPost<{ message: string }>(`${B}/forgot-password`, { email });
}

export function executePasswordReset(token: string, new_password: string) {
  return apiPost<{ message: string }>(`${B}/reset-password`, {
    token,
    new_password,
  });
}

export type TwoFactorMethod = "EMAIL_OTP" | "SMS_OTP" | "AUTHENTICATOR_APP";

export type ContactVerificationChannel = "EMAIL" | "PHONE";

export interface UserSettings {
  emailNotifs: boolean;
  smsNotifs: boolean;
  forumDigest: boolean;
  twoFactor: boolean;
  twoFactorMethod: TwoFactorMethod | null;
  emailVerified?: boolean;
  phoneVerified?: boolean;
  publicProfile: boolean;
  passwordChangedAt: string | null;
}

export interface TwoFactorSetupResponse {
  method: TwoFactorMethod;
  destination: string;
  expiresInMinutes: number;
  qrCodeDataUrl?: string;
  manualKey?: string;
  simulated?: boolean;
}

export interface ContactVerificationSetupResponse {
  channel: ContactVerificationChannel;
  destination: string;
  expiresInMinutes: number;
  simulated?: boolean;
}

export function getMySettings() {
  return apiGet<UserSettings>("/api/proxy/auth/me/settings");
}

export function updateMySettings(data: Partial<UserSettings>) {
  return apiPatch<UserSettings>("/api/proxy/auth/me/settings", data);
}

export function initiateTwoFactorSetup(method: TwoFactorMethod) {
  return apiPost<TwoFactorSetupResponse>("/api/proxy/auth/me/2fa/setup", {
    method,
  });
}

export function verifyTwoFactorSetup(method: TwoFactorMethod, code: string) {
  return apiPost<UserSettings>("/api/proxy/auth/me/2fa/verify", {
    method,
    code,
  });
}

export function initiateContactVerification(channel: ContactVerificationChannel) {
  return apiPost<ContactVerificationSetupResponse>("/api/proxy/auth/me/contact-verification/send", {
    channel,
  });
}

export function verifyContactVerification(channel: ContactVerificationChannel, code: string) {
  return apiPost<UserSettings>("/api/proxy/auth/me/contact-verification/verify", {
    channel,
    code,
  });
}

export function changeMyPassword(data: { current_password: string; new_password: string }) {
  return apiPost<{ message: string; passwordChangedAt: string }>("/api/proxy/auth/me/change-password", data);
}

export function deactivateMyAccount(data?: { reason?: string; password?: string }) {
  return apiPost<{ message: string }>("/api/proxy/auth/me/deactivate", data ?? {});
}

export interface PublicScholarRecentPost {
  post_id: number;
  title: string;
  category: string | null;
  views_count: number;
  comments_count: number;
  created_at: string;
}

export interface PublicScholarProfile {
  user_id: number;
  is_public: boolean;
  is_self: boolean;
  first_name: string;
  middle_name: string | null;
  last_name: string;
  suffix: string | null;
  gender: string | null;
  email: string;
  bio: string | null;
  avatar_url: string | null;
  banner_url: string | null;
  school_name: string | null;
  course_of_study: string | null;
  current_year_level: number | null;
  scholarship_track: string | null;
  member_since: string;
  forum_posts_count: number;
  forum_comments_count: number;
  recent_posts: PublicScholarRecentPost[];
}

export function getPublicScholarProfile(userId: number) {
  return apiGet<PublicScholarProfile>(`/api/proxy/auth/scholars/${userId}/public-profile`);
}

export function googleLogin(credential: string) {
  return apiPost<LoginResponse | MfaChallengeResponse>(`${B}/google`, { credential });
}

export function sendMfaChallenge(mfaToken: string, method: "EMAIL_OTP" | "SMS_OTP") {
  return apiPost<{
    mfaMethod: "EMAIL_OTP" | "SMS_OTP";
    mfaDestination: string;
  }>(`${B}/mfa/send`, { mfaToken, method });
}

export function verifyMfaChallenge(data: {
  mfaToken: string;
  code: string;
  method?: TwoFactorMethod;
  rememberDevice?: boolean;
  remember?: boolean;
}) {
  return apiPost<LoginResponse>(`${B}/mfa/verify`, data);
}
