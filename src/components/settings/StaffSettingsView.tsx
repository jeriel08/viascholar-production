"use client";

import {
  AlertCircle,
  AlertTriangle,
  Bell,
  CheckCircle2,
  ChevronRight,
  KeyRound,
  Loader2,
  Mail,
  MessageSquare,
  Percent,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import type React from "react";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  BAD,
  BAD_BG,
  BORDER_SUBTLE,
  GOOD,
  LINE,
  NAVY,
  SHADOW_SM,
  s,
  TINT,
  ToggleIcon,
  WARN,
  WARN_BG,
  WHITE,
} from "@/components/Coordinatorshared";
import { PageHeader } from "@/components/PageHeader";
import { AcademicTermPolicyCard } from "@/components/settings/AcademicTermPolicyCard";
import { SubmissionDeadlinesCard } from "@/components/deadlines/SubmissionDeadlinesCard";
import { ChangePasswordDrawer, formatPasswordChangedText } from "@/components/settings/ChangePasswordDrawer";
import { ConfirmDisableSettingDialog } from "@/components/settings/ConfirmDisableSettingDialog";
import { ContactVerificationDialog } from "@/components/settings/ContactVerificationDialog";
import { DeactivateAccountDrawer } from "@/components/settings/DeactivateAccountDrawer";
import { TWO_FACTOR_METHOD_LABELS, TwoFactorDialog } from "@/components/settings/TwoFactorDialog";
import { useAuth } from "@/contexts/AuthContext";
import { useSocketEvent } from "@/contexts/SocketContext";
import { ApiError } from "@/lib/api";
import {
  type ContactVerificationSetupResponse,
  getMe,
  getMySettings,
  initiateContactVerification,
  type UserSettings,
  updateMySettings,
} from "@/lib/api/auth";
import { type GlobalSettings, getSettings, updateSettings } from "@/lib/api/settings";
import { thresholdSchema } from "@/lib/validation";

export type StaffSettingsRole = "coordinator" | "grantor";

interface RoleCopy {
  pageSubtitle: string;
  emailNotifDesc: string;
  reviewTitle: string;
  reviewSubtitle: string;
  emailDesc: string;
  deactivateDesc: string;
}

const ROLE_COPY: Record<StaffSettingsRole, RoleCopy> = {
  coordinator: {
    pageSubtitle: "Manage notifications, security, review thresholds, and account access.",
    emailNotifDesc: "Receive email updates about applicant reviews, grade submissions, and system notices.",
    reviewTitle: "Review preferences",
    reviewSubtitle: "Global scholarship retention threshold applied during grade and applicant reviews",
    emailDesc: "Your registered coordinator email address.",
    deactivateDesc: "Temporarily disable your ViaScholar coordinator account and sign out.",
  },
  grantor: {
    pageSubtitle: "Manage notifications, security, retention thresholds, and account access.",
    emailNotifDesc: "Receive email updates about disbursement approvals, scholar risk alerts, and system notices.",
    reviewTitle: "Retention preferences",
    reviewSubtitle: "Global scholarship retention threshold applied across funded scholars and evaluations",
    emailDesc: "Your registered grantor email address.",
    deactivateDesc: "Temporarily disable your ViaScholar grantor account and sign out.",
  },
};

const MUTED = "#8a8a84";
const HAIRLINE = "#EEF0F3";
const SHADOW_MD = "0 14px 32px -14px rgba(20,33,58,0.18)";

type Tone = "neutral" | "warn" | "danger";
type NotificationKey = "emailNotifs" | "forumDigest";
type StaffSettingKey = NotificationKey | "twoFactor";

const STAFF_DISABLE_META: Record<
  StaffSettingKey,
  { label: string; description: string; tone: "warning" | "destructive" }
> = {
  emailNotifs: {
    label: "Email notifications",
    description: "You will stop receiving email notifications for important review alerts, updates, and activity.",
    tone: "warning",
  },
  forumDigest: {
    label: "Forum activity & digest",
    description: "You will stop receiving notifications for replies and weekly highlights from the community forum.",
    tone: "warning",
  },
  twoFactor: {
    label: "Two-factor authentication",
    description:
      "Disabling two-factor authentication removes the extra verification step when signing in and clears your active 2FA method. This reduces your account security.",
    tone: "destructive",
  },
};

const DEFAULT_SETTINGS: UserSettings = {
  emailNotifs: true,
  smsNotifs: true,
  forumDigest: true,
  twoFactor: false,
  twoFactorMethod: null,
  emailVerified: false,
  phoneVerified: false,
  publicProfile: false,
  passwordChangedAt: null,
};

const TONE_ICON_BG: Record<Tone, string> = { neutral: TINT, warn: WARN_BG, danger: BAD_BG };
const TONE_ICON_COLOR: Record<Tone, string> = { neutral: NAVY, warn: WARN, danger: BAD };
const TONE_TITLE_COLOR: Record<Tone, string> = { neutral: NAVY, warn: WARN, danger: BAD };
const TONE_BORDER: Record<Tone, string> = {
  neutral: BORDER_SUBTLE,
  warn: `1px solid ${WARN_BG}`,
  danger: `1px solid ${BAD_BG}`,
};

interface SettingsSectionProps {
  title: string;
  subtitle: string;
  icon: ReactNode;
  children: ReactNode;
  tone?: Tone;
  badge?: string;
}

function SettingsSection({ title, subtitle, icon, children, tone = "neutral", badge }: SettingsSectionProps) {
  return (
    <div
      style={{
        background: WHITE,
        border: TONE_BORDER[tone],
        borderRadius: 20,
        padding: "26px 28px 12px",
        marginBottom: 20,
        boxShadow: SHADOW_SM,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 14,
          marginBottom: 20,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14, minWidth: 0 }}>
          <span
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              background: TONE_ICON_BG[tone],
              color: TONE_ICON_COLOR[tone],
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            {icon}
          </span>
          <div>
            <h3
              style={{
                fontFamily: "'Inter', sans-serif",
                fontSize: "1.08rem",
                fontWeight: 700,
                color: TONE_TITLE_COLOR[tone],
                lineHeight: 1.2,
              }}
            >
              {title}
            </h3>
            <p style={{ fontSize: "0.8rem", color: MUTED, marginTop: 1 }}>{subtitle}</p>
          </div>
        </div>
        {badge && (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
              fontSize: "0.74rem",
              fontWeight: 600,
              color: "#2E6F40",
              background: "#EDF7F0",
              border: "1px solid #C6E6D0",
              borderRadius: 999,
              padding: "3px 10px",
              flexShrink: 0,
            }}
          >
            <CheckCircle2 size={12} />
            {badge}
          </span>
        )}
      </div>
      <div className="vs-settings-rows" style={{ display: "flex", flexDirection: "column" }}>
        {children}
      </div>
    </div>
  );
}

interface SettingsRowProps {
  icon: ReactNode;
  label: string;
  desc: string;
  helper?: string;
  actionLabel?: string;
  onAction?: () => void;
  on: boolean;
  disabled?: boolean;
  saving?: boolean;
  onToggle: () => void;
}

function SettingsRow({
  icon,
  label,
  desc,
  helper,
  actionLabel,
  onAction,
  on,
  disabled = false,
  saving = false,
  onToggle,
}: SettingsRowProps) {
  return (
    <div
      className="vs-settings-row"
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 20,
        padding: "16px 10px",
        borderBottom: `1px solid ${HAIRLINE}`,
        borderRadius: 12,
      }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", gap: 12, minWidth: 0 }}>
        <span
          style={{
            width: 30,
            height: 30,
            borderRadius: 9,
            background: on ? "#DDEEE3" : TINT,
            color: on ? GOOD : NAVY,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
            marginTop: 1,
            transition: "background-color 0.15s ease, color 0.15s ease",
          }}
        >
          {icon}
        </span>
        <div style={{ minWidth: 0 }}>
          <p style={{ fontSize: "0.92rem", fontWeight: 600, color: NAVY, marginBottom: 3 }}>{label}</p>
          <p style={{ fontSize: "0.8rem", color: MUTED, lineHeight: 1.5 }}>{desc}</p>
          {(helper || (actionLabel && onAction)) && (
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, marginTop: 4 }}>
              {helper && <span style={{ fontSize: "0.75rem", color: NAVY, fontWeight: 500 }}>{helper}</span>}
              {actionLabel && onAction && (
                <button
                  type="button"
                  onClick={onAction}
                  disabled={disabled}
                  style={{
                    fontSize: "0.75rem",
                    fontWeight: 600,
                    color: NAVY,
                    textDecoration: "underline",
                    cursor: disabled ? "not-allowed" : "pointer",
                  }}
                >
                  {actionLabel}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
        {saving ? (
          <Loader2 size={15} className="animate-spin" style={{ color: MUTED }} />
        ) : (
          <span
            style={{
              fontSize: "0.76rem",
              fontWeight: 700,
              color: on ? GOOD : "#b8b8b2",
              minWidth: 26,
              textAlign: "right",
            }}
          >
            {on ? "On" : "Off"}
          </span>
        )}
        <button
          type="button"
          onClick={onToggle}
          disabled={disabled || saving}
          aria-pressed={on}
          aria-label={label}
          style={{
            flexShrink: 0,
            cursor: disabled || saving ? "not-allowed" : "pointer",
            opacity: disabled || saving ? 0.55 : 1,
            display: "flex",
          }}
        >
          <ToggleIcon on={on} />
        </button>
      </div>
    </div>
  );
}

interface ActionRowProps {
  icon: ReactNode;
  label: string;
  desc: string;
  badge?: ReactNode;
  buttonLabel: string;
  tone?: Tone;
  disabled?: boolean;
  onClick?: () => void;
}

function ActionRow({
  icon,
  label,
  desc,
  badge,
  buttonLabel,
  tone = "neutral",
  disabled = false,
  onClick,
}: ActionRowProps) {
  const btnClass =
    tone === "danger"
      ? "vs-action-btn vs-action-btn-danger"
      : tone === "warn"
        ? "vs-action-btn vs-action-btn-warn"
        : "vs-action-btn";
  const btnStyle: React.CSSProperties =
    tone === "danger" ? dangerBtnStyle : tone === "warn" ? warnBtnStyle : actionBtnStyle;

  return (
    <div
      className="vs-settings-row"
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 20,
        padding: "16px 10px",
        borderBottom: `1px solid ${HAIRLINE}`,
        borderRadius: 12,
      }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", gap: 12, minWidth: 0 }}>
        <span
          style={{
            width: 30,
            height: 30,
            borderRadius: 9,
            background: TONE_ICON_BG[tone],
            color: TONE_ICON_COLOR[tone],
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
            marginTop: 1,
          }}
        >
          {icon}
        </span>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginBottom: 3 }}>
            <p style={{ fontSize: "0.92rem", fontWeight: 600, color: NAVY }}>{label}</p>
            {badge}
          </div>
          <p style={{ fontSize: "0.8rem", color: MUTED, lineHeight: 1.5 }}>{desc}</p>
        </div>
      </div>
      {onClick && (
        <button
          type="button"
          onClick={onClick}
          disabled={disabled}
          className={btnClass}
          style={{
            ...btnStyle,
            opacity: disabled ? 0.55 : 1,
            cursor: disabled ? "not-allowed" : "pointer",
          }}
        >
          {buttonLabel}
          <ChevronRight size={14} strokeWidth={2.4} />
        </button>
      )}
    </div>
  );
}

const actionBtnStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 6,
  background: TINT,
  color: NAVY,
  fontWeight: 600,
  fontSize: "0.84rem",
  padding: "10px 16px 10px 18px",
  borderRadius: 999,
  whiteSpace: "nowrap",
  cursor: "pointer",
  flexShrink: 0,
  transition: "background-color 0.15s ease, box-shadow 0.15s ease, transform 0.1s ease",
};

const warnBtnStyle: React.CSSProperties = {
  ...actionBtnStyle,
  background: WARN_BG,
  color: WARN,
};

const dangerBtnStyle: React.CSSProperties = {
  ...actionBtnStyle,
  background: BAD_BG,
  color: BAD,
};

const numberInputStyle: React.CSSProperties = {
  width: 96,
  textAlign: "center",
  border: `1px solid ${LINE}`,
  borderRadius: 12,
  padding: "9px 12px",
  fontSize: "0.9rem",
  color: NAVY,
  fontWeight: 600,
  outline: "none",
  flexShrink: 0,
};

export function StaffSettingsView({ staffRole }: { staffRole: StaffSettingsRole }) {
  const { logout } = useAuth();
  const copy = ROLE_COPY[staffRole];

  // Synced user settings
  const [toggles, setToggles] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [savingKeys, setSavingKeys] = useState<Partial<Record<NotificationKey | "twoFactor", boolean>>>({});

  // Global GWA retention threshold
  const [globalSettings, setGlobalSettings] = useState<GlobalSettings | null>(null);
  const [thresholdDraft, setThresholdDraft] = useState("90");
  const [thresholdError, setThresholdError] = useState<string | null>(null);
  const [savingThreshold, setSavingThreshold] = useState(false);

  // Dialog & drawer states
  const [twoFactorOpen, setTwoFactorOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const [pendingDisable, setPendingDisable] = useState<{
    key: StaffSettingKey;
    label: string;
    description: string;
    tone: "warning" | "destructive";
  } | null>(null);

  // Email verification dialog state
  const [contactVerifyOpen, setContactVerifyOpen] = useState(false);
  const [contactSetup, setContactSetup] = useState<ContactVerificationSetupResponse | null>(null);
  const [contactSending, setContactSending] = useState(false);
  const [contactSendError, setContactSendError] = useState<string | null>(null);

  const fetchAllSettings = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [userSettingsRes, meRes, globalRes] = await Promise.allSettled([getMySettings(), getMe(), getSettings()]);

      if (userSettingsRes.status === "fulfilled") {
        setToggles(userSettingsRes.value);
      } else {
        throw userSettingsRes.reason;
      }

      if (meRes.status === "fulfilled") {
        setUserEmail(meRes.value.email || null);
      }

      if (globalRes.status === "fulfilled") {
        setGlobalSettings(globalRes.value);
        setThresholdDraft(String(Number(globalRes.value.grade_threshold)));
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchAllSettings();
  }, [fetchAllSettings]);

  useSocketEvent<GlobalSettings>("settings:updated", (updated) => {
    if (updated) {
      const normalizedThreshold = Number(updated.grade_threshold);
      setGlobalSettings({
        ...updated,
        grade_threshold: Number.isFinite(normalizedThreshold) ? normalizedThreshold : 90,
      });
      if (Number.isFinite(normalizedThreshold)) {
        setThresholdDraft(String(normalizedThreshold));
      }
    }
  });

  const applyNotificationToggle = async (key: NotificationKey, label: string, nextValue: boolean) => {
    const previousValue = toggles[key];

    setToggles((prev) => ({ ...prev, [key]: nextValue }));
    setSavingKeys((prev) => ({ ...prev, [key]: true }));

    try {
      const updated = await updateMySettings({ [key]: nextValue });
      setToggles(updated);
      toast.success(`${label} ${nextValue ? "enabled" : "disabled"}.`);
    } catch (err) {
      setToggles((prev) => ({ ...prev, [key]: previousValue }));
      toast.error(err instanceof Error ? err.message : `Failed to update ${label.toLowerCase()}.`);
    } finally {
      setSavingKeys((prev) => ({ ...prev, [key]: false }));
    }
  };

  const handleNotificationToggle = async (key: NotificationKey, label: string) => {
    if (loading || savingKeys[key]) return;

    if (toggles[key]) {
      const meta = STAFF_DISABLE_META[key];
      setPendingDisable({ key, label: meta.label, description: meta.description, tone: meta.tone });
      return;
    }

    await applyNotificationToggle(key, label, true);
  };

  const executeDisableTwoFactor = async () => {
    const prevTwoFactor = toggles.twoFactor;
    const prevMethod = toggles.twoFactorMethod;

    setToggles((prev) => ({ ...prev, twoFactor: false, twoFactorMethod: null }));
    setSavingKeys((prev) => ({ ...prev, twoFactor: true }));

    try {
      const updated = await updateMySettings({ twoFactor: false });
      setToggles(updated);
      toast.success("Two-factor authentication disabled.");
    } catch (err) {
      setToggles((prev) => ({ ...prev, twoFactor: prevTwoFactor, twoFactorMethod: prevMethod }));
      toast.error(err instanceof Error ? err.message : "Failed to disable two-factor authentication.");
    } finally {
      setSavingKeys((prev) => ({ ...prev, twoFactor: false }));
    }
  };

  const handleTwoFactorToggle = async () => {
    if (loading || savingKeys.twoFactor) return;

    if (!toggles.twoFactor) {
      setTwoFactorOpen(true);
      return;
    }

    const meta = STAFF_DISABLE_META.twoFactor;
    setPendingDisable({ key: "twoFactor", label: meta.label, description: meta.description, tone: meta.tone });
  };

  const handleConfirmDisable = async () => {
    if (!pendingDisable) return;
    if (pendingDisable.key === "twoFactor") {
      await executeDisableTwoFactor();
    } else {
      await applyNotificationToggle(pendingDisable.key, pendingDisable.label, false);
    }
    setPendingDisable(null);
  };

  const handleSendEmailVerification = async () => {
    setContactSending(true);
    setContactSendError(null);
    try {
      const data = await initiateContactVerification("EMAIL");
      setContactSetup(data);
    } catch (err) {
      setContactSendError(err instanceof Error ? err.message : "Failed to send email verification code.");
    } finally {
      setContactSending(false);
    }
  };

  const openEmailVerifyDialog = () => {
    setContactSetup(null);
    setContactSendError(null);
    setContactVerifyOpen(true);
    void handleSendEmailVerification();
  };

  const handleSaveThreshold = async () => {
    if (savingThreshold) return;
    const numericValue = Number(thresholdDraft);
    const parsed = thresholdSchema.safeParse(numericValue);
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message ?? "Invalid threshold.";
      setThresholdError(msg);
      toast.error(msg);
      return;
    }

    setSavingThreshold(true);
    setThresholdError(null);
    try {
      const updated = await updateSettings(parsed.data);
      setGlobalSettings(updated);
      setThresholdDraft(String(Number(updated.grade_threshold)));
      toast.success(`Global GWA retention threshold saved (${Number(updated.grade_threshold).toFixed(2)}%).`);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Failed to update GWA threshold.";
      setThresholdError(msg);
      toast.error(msg);
    } finally {
      setSavingThreshold(false);
    }
  };

  const savedThreshold = globalSettings ? Number(globalSettings.grade_threshold) : null;
  const parsedDraft = Number(thresholdDraft);
  const isThresholdDirty =
    savedThreshold !== null &&
    thresholdDraft.trim() !== "" &&
    Number.isFinite(parsedDraft) &&
    parsedDraft !== savedThreshold;

  const syncBadge = loading ? "Syncing..." : loadError ? undefined : "Synced";

  return (
    <div style={{ height: "100vh", display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <style>{`
        .vs-settings-row { transition: background-color 0.15s ease; }
        .vs-settings-row:hover { background-color: #FAFBFC; }
        .vs-action-btn:hover { background-color: #E4E9EF; box-shadow: ${SHADOW_MD}; transform: translateY(-1px); }
        .vs-action-btn-warn:hover { background-color: #F8E7B8; box-shadow: ${SHADOW_MD}; transform: translateY(-1px); }
        .vs-action-btn-danger:hover { background-color: #F0D3CD; box-shadow: ${SHADOW_MD}; transform: translateY(-1px); }
        .vs-settings-rows > div:last-child { border-bottom: none; }
      `}</style>

      {/* ---------------- Page-level navbar ---------------- */}
      <PageHeader title="Settings" subtitle={copy.pageSubtitle} />

      <div style={{ ...s.mainContent, padding: s.mainContent.padding, flexGrow: 1, minHeight: 0, overflowY: "auto" }}>
        <div style={{ maxWidth: 760, margin: "0 auto", padding: "24px 4px 60px" }}>
          <SettingsSection
            title="Notifications"
            subtitle="Choose what the system keeps you updated on"
            icon={<Bell size={18} strokeWidth={2.2} />}
            badge={syncBadge}
          >
            {loadError && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  padding: "10px 14px",
                  marginBottom: 8,
                  borderRadius: 10,
                  background: "#FDF2F0",
                  border: "1px solid #F0C9BC",
                  color: "#8a3a2e",
                  fontSize: "0.82rem",
                }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                  <Bell size={15} />
                  {loadError}
                </span>
                <button
                  type="button"
                  onClick={() => void fetchAllSettings()}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    fontWeight: 600,
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                  }}
                >
                  <RefreshCw size={13} />
                  Retry
                </button>
              </div>
            )}

            <SettingsRow
              icon={<Mail size={15} strokeWidth={2.2} />}
              label="Email notifications"
              desc={copy.emailNotifDesc}
              on={toggles.emailNotifs}
              disabled={loading || Boolean(loadError)}
              saving={Boolean(savingKeys.emailNotifs)}
              onToggle={() => void handleNotificationToggle("emailNotifs", "Email notifications")}
            />
            <SettingsRow
              icon={<MessageSquare size={15} strokeWidth={2.2} />}
              label="Forum activity & digest"
              desc="Receive notifications for forum discussion replies and weekly community highlights."
              on={toggles.forumDigest}
              disabled={loading || Boolean(loadError)}
              saving={Boolean(savingKeys.forumDigest)}
              onToggle={() => void handleNotificationToggle("forumDigest", "Forum activity & digest")}
            />
          </SettingsSection>

          <SettingsSection
            title="Security"
            subtitle="Protect account access and login credentials"
            icon={<ShieldCheck size={18} strokeWidth={2.2} />}
          >
            <SettingsRow
              icon={<ShieldCheck size={15} strokeWidth={2.2} />}
              label="Two-factor authentication"
              desc="Require a second verification step via Email OTP or Authenticator App when signing in."
              helper={
                toggles.twoFactor && toggles.twoFactorMethod
                  ? `Active method: ${TWO_FACTOR_METHOD_LABELS[toggles.twoFactorMethod]}`
                  : undefined
              }
              actionLabel={toggles.twoFactor ? "Change method" : undefined}
              onAction={toggles.twoFactor ? () => setTwoFactorOpen(true) : undefined}
              on={toggles.twoFactor}
              disabled={loading || Boolean(loadError)}
              saving={Boolean(savingKeys.twoFactor)}
              onToggle={() => void handleTwoFactorToggle()}
            />
            <ActionRow
              icon={<KeyRound size={15} strokeWidth={2.2} />}
              label="Password"
              desc={formatPasswordChangedText(toggles.passwordChangedAt)}
              buttonLabel="Change password"
              disabled={loading || Boolean(loadError)}
              onClick={() => setPasswordOpen(true)}
            />
          </SettingsSection>

          <SettingsSection
            title={copy.reviewTitle}
            subtitle={copy.reviewSubtitle}
            icon={<Percent size={18} strokeWidth={2.2} />}
            tone="warn"
          >
            <div
              className="vs-settings-row"
              style={{
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 16,
                padding: "16px 10px",
                borderRadius: 12,
              }}
            >
              <div style={{ display: "flex", alignItems: "flex-start", gap: 12, minWidth: 0, flex: "1 1 280px" }}>
                <span
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 9,
                    background: WARN_BG,
                    color: WARN,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                    marginTop: 1,
                  }}
                >
                  <Percent size={15} strokeWidth={2.2} />
                </span>
                <div style={{ minWidth: 0 }}>
                  <p style={{ fontSize: "0.92rem", fontWeight: 600, color: NAVY, marginBottom: 3 }}>
                    Default GWA retention threshold (%)
                  </p>
                  <p style={{ fontSize: "0.8rem", color: MUTED, lineHeight: 1.5 }}>
                    Minimum GWA percentage a scholar must maintain to remain eligible without a warning flag.
                  </p>
                  {globalSettings?.updated_at && (
                    <p style={{ fontSize: "0.74rem", color: MUTED, marginTop: 4 }}>
                      Current active threshold:{" "}
                      <strong style={{ color: NAVY }}>{Number(globalSettings.grade_threshold).toFixed(2)}%</strong>{" "}
                      (updated {new Date(globalSettings.updated_at).toLocaleDateString("en-US")})
                    </p>
                  )}
                  {thresholdError && (
                    <p style={{ fontSize: "0.76rem", color: BAD, fontWeight: 600, marginTop: 4 }}>{thresholdError}</p>
                  )}
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  max={100}
                  aria-label="Default GWA retention threshold percentage"
                  value={thresholdDraft}
                  disabled={loading || savingThreshold || globalSettings === null}
                  onChange={(e) => {
                    setThresholdDraft(e.target.value);
                    if (thresholdError) setThresholdError(null);
                  }}
                  style={numberInputStyle}
                />
                <button
                  type="button"
                  onClick={() => void handleSaveThreshold()}
                  disabled={loading || savingThreshold || globalSettings === null || !isThresholdDirty}
                  className="vs-action-btn vs-action-btn-warn"
                  style={{
                    ...warnBtnStyle,
                    opacity: loading || savingThreshold || globalSettings === null || !isThresholdDirty ? 0.55 : 1,
                    cursor:
                      loading || savingThreshold || globalSettings === null || !isThresholdDirty
                        ? "not-allowed"
                        : "pointer",
                  }}
                >
                  {savingThreshold ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      Saving...
                    </>
                  ) : (
                    "Save threshold"
                  )}
                </button>
              </div>
            </div>
          </SettingsSection>

          <AcademicTermPolicyCard canEdit className="mb-5" />
      <SubmissionDeadlinesCard canEdit className="mb-5" />

          <SettingsSection
            title="Account"
            subtitle="Verification status and sensitive account-level actions"
            icon={<AlertTriangle size={18} strokeWidth={2.2} />}
            tone="danger"
          >
            <ActionRow
              icon={<Mail size={15} strokeWidth={2.2} />}
              label="Email address"
              desc={userEmail || copy.emailDesc}
              badge={
                toggles.emailVerified ? (
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 4,
                      fontSize: "0.72rem",
                      fontWeight: 600,
                      color: "#2E6F40",
                      background: "#EDF7F0",
                      border: "1px solid #C6E6D0",
                      borderRadius: 999,
                      padding: "2px 8px",
                    }}
                  >
                    <CheckCircle2 size={11} />
                    Verified
                  </span>
                ) : (
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 4,
                      fontSize: "0.72rem",
                      fontWeight: 600,
                      color: "#9A6700",
                      background: "#FFF8E1",
                      border: "1px solid #F3DCA2",
                      borderRadius: 999,
                      padding: "2px 8px",
                    }}
                  >
                    <AlertCircle size={11} />
                    Unverified
                  </span>
                )
              }
              buttonLabel="Verify email"
              disabled={loading || Boolean(loadError)}
              onClick={!toggles.emailVerified ? openEmailVerifyDialog : undefined}
            />
            <ActionRow
              icon={<AlertTriangle size={15} strokeWidth={2.2} />}
              label="Deactivate account"
              desc={copy.deactivateDesc}
              buttonLabel="Deactivate"
              tone="danger"
              disabled={loading || Boolean(loadError)}
              onClick={() => setDeactivateOpen(true)}
            />
          </SettingsSection>
        </div>
      </div>

      {/* ---------------- Dialogs & Drawers ---------------- */}
      <TwoFactorDialog
        open={twoFactorOpen}
        onOpenChange={setTwoFactorOpen}
        currentTwoFactor={toggles.twoFactor}
        currentMethod={toggles.twoFactorMethod}
        userEmail={userEmail}
        allowSms={false}
        onVerified={(updated) => setToggles(updated)}
      />

      <ChangePasswordDrawer
        open={passwordOpen}
        onOpenChange={setPasswordOpen}
        onPasswordChanged={(passwordChangedAt) => setToggles((prev) => ({ ...prev, passwordChangedAt }))}
      />

      <ContactVerificationDialog
        open={contactVerifyOpen}
        onOpenChange={setContactVerifyOpen}
        channel="EMAIL"
        setupData={contactSetup}
        sending={contactSending}
        initialError={contactSendError}
        onResend={handleSendEmailVerification}
        onVerified={(updated) => setToggles(updated)}
      />

      <DeactivateAccountDrawer
        open={deactivateOpen}
        onOpenChange={setDeactivateOpen}
        roleLabel={staffRole}
        onDeactivated={async () => {
          await logout();
        }}
      />

      <ConfirmDisableSettingDialog
        open={Boolean(pendingDisable)}
        onOpenChange={(open) => {
          if (!open) setPendingDisable(null);
        }}
        settingLabel={pendingDisable?.label ?? ""}
        description={pendingDisable?.description ?? ""}
        tone={pendingDisable?.tone ?? "warning"}
        loading={Boolean(pendingDisable && savingKeys[pendingDisable.key])}
        onConfirm={handleConfirmDisable}
      />
    </div>
  );
}
