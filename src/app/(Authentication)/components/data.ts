export interface BrandStat {
  value: string;
  label: string;
}

export const TRACKS = ["Academic Track", "Financial Need Track", "Returning Scholar"];

export const BRAND_STATS: BrandStat[] = [
  { value: "120+", label: "Open scholarships" },
  { value: "₱42M+", label: "Disbursed to scholars" },
  { value: "3", label: "Application tracks" },
];

export const DASHBOARD_MAP: Record<string, string> = {
  ADMIN: "/AdminDashboard",
  COORDINATOR: "/CoordinatorDashboard",
  GRANTOR: "/grantDashboard",
  SCHOLAR: "/scholardashboard",
  APPLICANT: "/ApplicantsApplication",
};

export const PENDING_ONBOARDING_STATUSES = [
  "PENDING_SCHOOL_SELECTION",
  "PENDING_PROSPECTUS",
  "PENDING_HISTORICAL_CCG",
] as const;

export interface RoleHomeUser {
  role?: string | null;
  scholar_profile?: { academic_baseline_status?: string | null } | null;
}

export function scholarNeedsOnboarding(user: RoleHomeUser | null | undefined): boolean {
  if (user?.role?.toUpperCase() !== "SCHOLAR") return false;
  const status = user.scholar_profile?.academic_baseline_status;
  return !status || (PENDING_ONBOARDING_STATUSES as readonly string[]).includes(status);
}

export function getRoleHomePath(user: RoleHomeUser | null | undefined): string {
  const upper = user?.role?.toUpperCase();
  if (!upper) return "/login";
  if (upper === "SCHOLAR") {
    return scholarNeedsOnboarding(user) ? "/scholar-onboarding" : "/scholardashboard";
  }
  return DASHBOARD_MAP[upper] ?? "/login";
}

export function roleLabel(role: string): string {
  if (!role) return "Student account";
  return `${role.charAt(0)}${role.slice(1).toLowerCase()} account`;
}
