"use client";

import {
  AlertCircle,
  Bell,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Loader2,
  Mail,
  MessageSquare,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import Image from "next/image";
import { type FormEvent, type ReactNode, useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { ChangePasswordDrawer } from "@/components/settings/ChangePasswordDrawer";
import { ConfirmDisableSettingDialog } from "@/components/settings/ConfirmDisableSettingDialog";
import { DeactivateAccountDrawer } from "@/components/settings/DeactivateAccountDrawer";
import { useToast } from "@/components/ToastContext";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import {
  type ContactVerificationChannel,
  type ContactVerificationSetupResponse,
  getMe,
  getMySettings,
  initiateContactVerification,
  initiateTwoFactorSetup,
  type TwoFactorMethod,
  type TwoFactorSetupResponse,
  type UserSettings,
  updateMySettings,
  verifyContactVerification,
  verifyTwoFactorSetup,
} from "@/lib/api/auth";
import { NAVY, s, ToggleIcon } from "../../../../components/ScholarShared";

interface SettingsSectionProps {
  title: string;
  badge?: string;
  children: ReactNode;
  danger?: boolean;
}

function SettingsSection({ title, badge, children, danger }: SettingsSectionProps) {
  return (
    <div
      style={{
        ...s.settingsSection,
        border: danger ? "1px solid #F0C9BC" : s.settingsSection.border,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          marginBottom: 16,
        }}
      >
        <h3
          style={{
            ...s.settingsSectionTitle,
            marginBottom: 0,
            color: danger ? "#8a3a2e" : NAVY,
          }}
        >
          {title}
        </h3>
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
            }}
          >
            <CheckCircle2 size={12} />
            {badge}
          </span>
        )}
      </div>
      <div style={s.settingsRowList}>{children}</div>
    </div>
  );
}

interface SettingsRowProps {
  icon?: ReactNode;
  label: string;
  desc: string;
  helper?: ReactNode;
  action?: ReactNode;
  on: boolean;
  disabled?: boolean;
  saving?: boolean;
  onToggle: () => void;
}

function SettingsRow({ icon, label, desc, helper, action, on, disabled, saving, onToggle }: SettingsRowProps) {
  return (
    <div style={s.settingsRow}>
      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          gap: 12,
          minWidth: 0,
        }}
      >
        {icon && (
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              background: "#F5F2EB",
              color: NAVY,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
              marginTop: 2,
            }}
          >
            {icon}
          </div>
        )}
        <div style={{ minWidth: 0 }}>
          <p style={s.settingsRowLabel}>{label}</p>
          <p style={s.settingsRowDesc}>{desc}</p>
          {helper && <div style={{ fontSize: "0.76rem", color: "#5f6b7a", marginTop: 4 }}>{helper}</div>}
        </div>
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          flexShrink: 0,
        }}
      >
        {action}
        {saving && <Loader2 size={15} className="animate-spin text-muted-foreground" />}
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label={label}
          disabled={disabled || saving}
          onClick={onToggle}
          style={{
            flexShrink: 0,
            cursor: disabled || saving ? "not-allowed" : "pointer",
            opacity: disabled || saving ? 0.55 : 1,
          }}
        >
          <ToggleIcon on={on} />
        </button>
      </div>
    </div>
  );
}

// Default all switches to Off while syncing so every toggle renders uniformly during load.
const DEFAULT_SETTINGS: UserSettings = {
  emailNotifs: false,
  smsNotifs: false,
  forumDigest: false,
  twoFactor: false,
  twoFactorMethod: null,
  emailVerified: false,
  phoneVerified: false,
  publicProfile: false,
  passwordChangedAt: null,
};

const TWO_FACTOR_METHOD_LABELS: Record<TwoFactorMethod, string> = {
  EMAIL_OTP: "Email OTP",
  SMS_OTP: "SMS OTP",
  AUTHENTICATOR_APP: "Authenticator App",
};

function formatPasswordChangedDesc(passwordChangedAt: string | null): string {
  if (!passwordChangedAt) {
    return "Update your account password regularly to keep your account secure.";
  }
  const parsed = new Date(passwordChangedAt);
  if (Number.isNaN(parsed.getTime())) {
    return "Password updated recently.";
  }
  return `Last changed on ${parsed.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  })}.`;
}

type NotificationKey = "emailNotifs" | "smsNotifs" | "forumDigest" | "publicProfile";
type ScholarSettingKey = NotificationKey | "twoFactor";

const SCHOLAR_DISABLE_COPY: Record<
  ScholarSettingKey,
  { label: string; description: string; tone: "warning" | "destructive" }
> = {
  emailNotifs: {
    label: "Email notifications",
    description: "You will stop receiving email updates about your application stages, documents, contracts, and grades.",
    tone: "warning",
  },
  smsNotifs: {
    label: "SMS notifications",
    description: "You will stop receiving SMS alerts for time-sensitive scholarship reminders.",
    tone: "warning",
  },
  forumDigest: {
    label: "Forum activity & digest",
    description:
      "You will stop receiving notifications when someone replies to your forum posts or sends weekly highlights.",
    tone: "warning",
  },
  publicProfile: {
    label: "Public profile",
    description: "Other scholars will no longer be able to view your public profile, bio, and forum activity.",
    tone: "warning",
  },
  twoFactor: {
    label: "Two-factor authentication",
    description:
      "Disabling two-factor authentication removes the extra verification step when signing in and clears your active 2FA method. This reduces your account security.",
    tone: "destructive",
  },
};

export default function Settings() {
  const { showToast } = useToast();
  const { logout } = useAuth();

  const [toggles, setToggles] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [phoneNumber, setPhoneNumber] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [savingKeys, setSavingKeys] = useState<Partial<Record<NotificationKey | "twoFactor", boolean>>>({});

  // Two-factor setup dialog state
  const [twoFactorOpen, setTwoFactorOpen] = useState(false);
  const [selectedMethod, setSelectedMethod] = useState<TwoFactorMethod>("EMAIL_OTP");
  const [setupData, setSetupData] = useState<TwoFactorSetupResponse | null>(null);
  const [setupLoading, setSetupLoading] = useState(false);
  const [verifyCode, setVerifyCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [twoFactorError, setTwoFactorError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  // Contact (Email / Phone) verification dialog state
  const [contactVerifyOpen, setContactVerifyOpen] = useState(false);
  const [contactChannel, setContactChannel] = useState<ContactVerificationChannel>("EMAIL");
  const [contactSetup, setContactSetup] = useState<ContactVerificationSetupResponse | null>(null);
  const [contactSending, setContactSending] = useState(false);
  const [contactCode, setContactCode] = useState("");
  const [contactVerifying, setContactVerifying] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);

  // Change password & deactivate account drawer state
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const [pendingDisable, setPendingDisable] = useState<{
    key: ScholarSettingKey;
    label: string;
    description: string;
    tone: "warning" | "destructive";
  } | null>(null);

  const fetchSettings = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [settingsResult, meResult] = await Promise.allSettled([getMySettings(), getMe()]);
      if (settingsResult.status === "fulfilled") {
        setToggles(settingsResult.value);
      } else {
        throw settingsResult.reason;
      }

      if (meResult.status === "fulfilled") {
        setUserEmail(meResult.value.email || null);
        setPhoneNumber(meResult.value.scholar_profile?.phone_number || null);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load settings.";
      setLoadError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchSettings();
  }, [fetchSettings]);

  const applyNotificationToggle = async (key: NotificationKey, label: string, nextValue: boolean) => {
    const previousValue = toggles[key];

    setToggles((prev) => ({ ...prev, [key]: nextValue }));
    setSavingKeys((prev) => ({ ...prev, [key]: true }));

    try {
      const updated = await updateMySettings({ [key]: nextValue });
      setToggles(updated);
      showToast(`${label} ${nextValue ? "enabled" : "disabled"}.`, "success");
    } catch (err) {
      setToggles((prev) => ({ ...prev, [key]: previousValue }));
      const message = err instanceof Error ? err.message : `Failed to update ${label.toLowerCase()}.`;
      showToast(message, "error");
    } finally {
      setSavingKeys((prev) => ({ ...prev, [key]: false }));
    }
  };

  const handleNotificationToggle = async (key: NotificationKey, label: string) => {
    if (loading || savingKeys[key]) return;

    if (toggles[key]) {
      const meta = SCHOLAR_DISABLE_COPY[key];
      setPendingDisable({ key, label: meta.label, description: meta.description, tone: meta.tone });
      return;
    }

    if (key === "smsNotifs" && (!phoneNumber || !toggles.phoneVerified)) {
      showToast("Please verify your phone number first before enabling SMS notifications.", "error");
      return;
    }

    await applyNotificationToggle(key, label, true);
  };

  const openTwoFactorDialog = (initialMethod?: TwoFactorMethod) => {
    setSelectedMethod(initialMethod ?? toggles.twoFactorMethod ?? "EMAIL_OTP");
    setSetupData(null);
    setVerifyCode("");
    setTwoFactorError(null);
    setCopiedKey(false);
    setTwoFactorOpen(true);
  };

  const executeDisableTwoFactor = async () => {
    const prevTwoFactor = toggles.twoFactor;
    const prevMethod = toggles.twoFactorMethod;

    setToggles((prev) => ({
      ...prev,
      twoFactor: false,
      twoFactorMethod: null,
    }));
    setSavingKeys((prev) => ({ ...prev, twoFactor: true }));

    try {
      const updated = await updateMySettings({ twoFactor: false });
      setToggles(updated);
      showToast("Two-factor authentication disabled.", "success");
    } catch (err) {
      setToggles((prev) => ({
        ...prev,
        twoFactor: prevTwoFactor,
        twoFactorMethod: prevMethod,
      }));
      const message = err instanceof Error ? err.message : "Failed to disable two-factor authentication.";
      showToast(message, "error");
    } finally {
      setSavingKeys((prev) => ({ ...prev, twoFactor: false }));
    }
  };

  const handleTwoFactorToggle = async () => {
    if (loading || savingKeys.twoFactor) return;

    if (!toggles.twoFactor) {
      openTwoFactorDialog();
      return;
    }

    const meta = SCHOLAR_DISABLE_COPY.twoFactor;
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

  const handleStartTwoFactorSetup = async (methodToStart: TwoFactorMethod = selectedMethod) => {
    if (methodToStart === "SMS_OTP" && !phoneNumber) {
      setTwoFactorError("Please add a mobile phone number in your profile before enabling SMS OTP.");
      return;
    }

    setSetupLoading(true);
    setTwoFactorError(null);
    try {
      const data = await initiateTwoFactorSetup(methodToStart);
      setSetupData(data);
      setVerifyCode("");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to start two-factor setup.";
      setTwoFactorError(message);
    } finally {
      setSetupLoading(false);
    }
  };

  const handleVerifyTwoFactor = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!setupData) return;

    const trimmed = verifyCode.trim();
    if (!/^\d{6}$/.test(trimmed)) {
      setTwoFactorError("Please enter the 6-digit verification code.");
      return;
    }

    setVerifying(true);
    setTwoFactorError(null);
    try {
      const updated = await verifyTwoFactorSetup(setupData.method, trimmed);
      setToggles(updated);
      setTwoFactorOpen(false);
      showToast(`Two-factor authentication enabled (${TWO_FACTOR_METHOD_LABELS[setupData.method]}).`, "success");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Invalid verification code.";
      setTwoFactorError(message);
    } finally {
      setVerifying(false);
    }
  };

  const handleCopyManualKey = async (key: string) => {
    try {
      await navigator.clipboard.writeText(key);
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 2000);
    } catch {
      showToast("Unable to copy key to clipboard.", "error");
    }
  };

  const handleSendContactVerification = async (channel: ContactVerificationChannel) => {
    setContactSending(true);
    setContactError(null);
    try {
      const data = await initiateContactVerification(channel);
      setContactSetup(data);
      setContactCode("");
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : `Failed to send ${channel === "EMAIL" ? "email" : "SMS"} verification code.`;
      setContactError(message);
    } finally {
      setContactSending(false);
    }
  };

  const openContactVerifyDialog = (channel: ContactVerificationChannel) => {
    if (channel === "PHONE" && !phoneNumber) {
      showToast("Please add a mobile phone number in your profile first.", "error");
      return;
    }
    setContactChannel(channel);
    setContactSetup(null);
    setContactCode("");
    setContactError(null);
    setContactVerifyOpen(true);
    void handleSendContactVerification(channel);
  };

  const handleVerifyContactSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = contactCode.trim();
    if (!/^\d{6}$/.test(trimmed)) {
      setContactError("Please enter the 6-digit verification code.");
      return;
    }

    setContactVerifying(true);
    setContactError(null);
    try {
      const updated = await verifyContactVerification(contactChannel, trimmed);
      setToggles(updated);
      setContactVerifyOpen(false);
      showToast(
        contactChannel === "EMAIL" ? "Email address verified successfully." : "Phone number verified successfully.",
        "success",
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : "Invalid verification code.";
      setContactError(message);
    } finally {
      setContactVerifying(false);
    }
  };

  const syncBadge = loading ? "Syncing..." : loadError ? undefined : "Synced";

  return (
    <div
      style={{
        height: "100vh",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
    >
      {/* ---------------- Page-level navbar ---------------- */}
      <PageHeader title="Settings" subtitle="Manage your notifications, security, and privacy." />

      <div
        style={{
          ...s.mainContent,
          padding: s.mainContent.padding,
          flexGrow: 1,
          minHeight: 0,
          overflowY: "auto",
        }}
      >
        <div style={{ maxWidth: 760, margin: "0 auto", padding: "24px 4px 60px" }}>
          <SettingsSection title="Notifications" badge={syncBadge}>
            {loadError && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  padding: "10px 14px",
                  borderRadius: 10,
                  background: "#FDF2F0",
                  border: "1px solid #F0C9BC",
                  color: "#8a3a2e",
                  fontSize: "0.82rem",
                }}
              >
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <Bell size={15} />
                  {loadError}
                </span>
                <button
                  type="button"
                  onClick={() => void fetchSettings()}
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
              icon={<Mail size={16} />}
              label="Email notifications"
              desc="Get email updates about your application stages, documents, contracts, and grades."
              on={toggles.emailNotifs}
              disabled={loading || Boolean(loadError)}
              saving={Boolean(savingKeys.emailNotifs)}
              onToggle={() => void handleNotificationToggle("emailNotifs", "Email notifications")}
            />
            <SettingsRow
              icon={<Smartphone size={16} />}
              label="SMS notifications"
              desc="Receive a text preference for time-sensitive reminders."
              helper={
                !phoneNumber
                  ? "No mobile number saved in your profile yet. Add and verify a number first."
                  : !toggles.phoneVerified
                    ? `Registered mobile number: ${phoneNumber} — Verify your phone number in Account below to enable SMS notifications.`
                    : `Registered mobile number: ${phoneNumber} (Verified)`
              }
              on={toggles.smsNotifs}
              disabled={
                loading || Boolean(loadError) || (!toggles.smsNotifs && (!phoneNumber || !toggles.phoneVerified))
              }
              saving={Boolean(savingKeys.smsNotifs)}
              onToggle={() => void handleNotificationToggle("smsNotifs", "SMS notifications")}
            />
            <SettingsRow
              icon={<MessageSquare size={16} />}
              label="Forum activity & digest"
              desc="Receive notifications when someone replies to your forum posts or sends weekly highlights."
              on={toggles.forumDigest}
              disabled={loading || Boolean(loadError)}
              saving={Boolean(savingKeys.forumDigest)}
              onToggle={() => void handleNotificationToggle("forumDigest", "Forum activity & digest")}
            />
          </SettingsSection>

          <SettingsSection title="Security" badge={syncBadge}>
            <SettingsRow
              icon={<ShieldCheck size={16} />}
              label="Two-factor authentication"
              desc="Protect your account with Email OTP, SMS OTP, or an Authenticator App."
              helper={
                toggles.twoFactor && toggles.twoFactorMethod ? (
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 5,
                      color: NAVY,
                      fontWeight: 600,
                    }}
                  >
                    Active method: {TWO_FACTOR_METHOD_LABELS[toggles.twoFactorMethod]}
                  </span>
                ) : (
                  "Choose Email OTP, SMS OTP, or Authenticator App when enabling."
                )
              }
              action={
                toggles.twoFactor ? (
                  <button
                    type="button"
                    disabled={loading || Boolean(loadError) || Boolean(savingKeys.twoFactor)}
                    onClick={() => openTwoFactorDialog()}
                    style={{
                      ...s.settingsActionBtn,
                      padding: "6px 12px",
                      fontSize: "0.78rem",
                      cursor: loading || loadError ? "not-allowed" : "pointer",
                      opacity: loading || loadError ? 0.55 : 1,
                    }}
                  >
                    Change method
                  </button>
                ) : null
              }
              on={toggles.twoFactor}
              disabled={loading || Boolean(loadError)}
              saving={Boolean(savingKeys.twoFactor)}
              onToggle={() => void handleTwoFactorToggle()}
            />
            <div style={s.settingsRow}>
              <div
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 12,
                  minWidth: 0,
                }}
              >
                <div
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 10,
                    background: "#F5F2EB",
                    color: NAVY,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                    marginTop: 2,
                  }}
                >
                  <KeyRound size={16} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <p style={s.settingsRowLabel}>Password</p>
                  <p style={s.settingsRowDesc}>
                    {loading ? "Syncing password status..." : formatPasswordChangedDesc(toggles.passwordChangedAt)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPasswordOpen(true)}
                disabled={loading || Boolean(loadError)}
                style={{
                  ...s.settingsActionBtn,
                  cursor: loading || loadError ? "not-allowed" : "pointer",
                  opacity: loading || loadError ? 0.55 : 1,
                }}
              >
                Change password
              </button>
            </div>
          </SettingsSection>

          <SettingsSection title="Privacy" badge={syncBadge}>
            <SettingsRow
              label="Public profile"
              desc="Allow other scholars to view your public profile, bio, and forum activity."
              on={toggles.publicProfile}
              disabled={loading || Boolean(loadError)}
              saving={Boolean(savingKeys.publicProfile)}
              onToggle={() => handleNotificationToggle("publicProfile", "Public profile")}
            />
          </SettingsSection>

          <SettingsSection title="Account" badge={syncBadge}>
            <div style={s.settingsRow}>
              <div
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 12,
                  minWidth: 0,
                }}
              >
                <div
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 10,
                    background: "#F5F2EB",
                    color: NAVY,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                    marginTop: 2,
                  }}
                >
                  <Mail size={16} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <p style={{ ...s.settingsRowLabel, marginBottom: 0 }}>Email address</p>
                    {!loading &&
                      !loadError &&
                      (toggles.emailVerified ? (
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
                            padding: "2px 9px",
                          }}
                        >
                          <CheckCircle2 size={12} />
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
                            background: "#FFF8E6",
                            border: "1px solid #F5D78E",
                            borderRadius: 999,
                            padding: "2px 9px",
                          }}
                        >
                          <AlertCircle size={12} />
                          Unverified
                        </span>
                      ))}
                  </div>
                  <p style={{ ...s.settingsRowDesc, marginTop: 3 }}>
                    {loading ? "Syncing email verification status..." : (userEmail ?? "No email address on file.")}
                  </p>
                </div>
              </div>
              {!loading && !loadError && !toggles.emailVerified && (
                <button
                  type="button"
                  onClick={() => openContactVerifyDialog("EMAIL")}
                  style={{
                    ...s.settingsActionBtn,
                    cursor: "pointer",
                    flexShrink: 0,
                  }}
                >
                  Verify email
                </button>
              )}
            </div>

            <div style={s.settingsRow}>
              <div
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 12,
                  minWidth: 0,
                }}
              >
                <div
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 10,
                    background: "#F5F2EB",
                    color: NAVY,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                    marginTop: 2,
                  }}
                >
                  <Smartphone size={16} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <p style={{ ...s.settingsRowLabel, marginBottom: 0 }}>Phone number</p>
                    {!loading &&
                      !loadError &&
                      (toggles.phoneVerified && phoneNumber ? (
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
                            padding: "2px 9px",
                          }}
                        >
                          <CheckCircle2 size={12} />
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
                            background: "#FFF8E6",
                            border: "1px solid #F5D78E",
                            borderRadius: 999,
                            padding: "2px 9px",
                          }}
                        >
                          <AlertCircle size={12} />
                          Unverified
                        </span>
                      ))}
                  </div>
                  <p style={{ ...s.settingsRowDesc, marginTop: 3 }}>
                    {loading
                      ? "Syncing phone verification status..."
                      : phoneNumber
                        ? phoneNumber
                        : "Add a mobile phone number in your profile first."}
                  </p>
                </div>
              </div>
              {!loading && !loadError && !(toggles.phoneVerified && Boolean(phoneNumber)) && (
                <button
                  type="button"
                  disabled={!phoneNumber}
                  onClick={() => openContactVerifyDialog("PHONE")}
                  style={{
                    ...s.settingsActionBtn,
                    cursor: phoneNumber ? "pointer" : "not-allowed",
                    opacity: phoneNumber ? 1 : 0.55,
                    flexShrink: 0,
                  }}
                >
                  Verify phone
                </button>
              )}
            </div>

            <div style={s.settingsRow}>
              <div>
                <p style={s.settingsRowLabel}>Deactivate account</p>
                <p style={s.settingsRowDesc}>Temporarily disable your ViaScholar account.</p>
              </div>
              <button
                type="button"
                style={{
                  ...s.settingsDangerBtn,
                  opacity: loading || loadError ? 0.6 : 1,
                  cursor: loading || loadError ? "not-allowed" : "pointer",
                }}
                disabled={loading || Boolean(loadError)}
                onClick={() => setDeactivateOpen(true)}
              >
                Deactivate
              </button>
            </div>
          </SettingsSection>
        </div>
      </div>

      {/* ---------------- Two-Factor Authentication Setup Dialog ---------------- */}
      <Dialog open={twoFactorOpen} onOpenChange={setTwoFactorOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-navy">
              {toggles.twoFactor ? "Change Two-Factor Method" : "Enable Two-Factor Authentication"}
            </DialogTitle>
            <DialogDescription>
              {setupData
                ? "Enter the 6-digit verification code to confirm your setup."
                : "Choose how you would like to receive your verification codes."}
            </DialogDescription>
          </DialogHeader>

          {!setupData ? (
            <div className="grid gap-3 py-2">
              {(
                [
                  {
                    id: "EMAIL_OTP" as const,
                    title: "Email OTP",
                    desc: userEmail
                      ? `Send a 6-digit code to ${userEmail}`
                      : "Send a 6-digit code to your account email",
                    icon: Mail,
                    disabled: false,
                  },
                  {
                    id: "SMS_OTP" as const,
                    title: "SMS OTP",
                    desc: phoneNumber
                      ? `Send a 6-digit text code to ${phoneNumber}`
                      : "Add a mobile phone number in your profile first",
                    icon: Smartphone,
                    disabled: !phoneNumber,
                  },
                  {
                    id: "AUTHENTICATOR_APP" as const,
                    title: "Authenticator App",
                    desc: "Scan a QR code with Google Authenticator, Authy, or 1Password",
                    icon: QrCode,
                    disabled: false,
                  },
                ] as const
              ).map((option) => {
                const Icon = option.icon;
                const isSelected = selectedMethod === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    disabled={option.disabled || setupLoading}
                    onClick={() => {
                      setSelectedMethod(option.id);
                      setTwoFactorError(null);
                    }}
                    className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all ${
                      isSelected
                        ? "border-navy bg-[#F5F7FA] ring-1 ring-navy/20"
                        : "border-border bg-card hover:bg-muted/40"
                    } ${option.disabled ? "cursor-not-allowed opacity-55" : "cursor-pointer"}`}
                  >
                    <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#F5F2EB] text-navy">
                      <Icon className="size-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-navy">{option.title}</span>
                        {toggles.twoFactor && toggles.twoFactorMethod === option.id && (
                          <span className="rounded-full bg-[#EDF7F0] px-2 py-0.5 text-[11px] font-semibold text-[#2E6F40]">
                            Current
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">{option.desc}</p>
                    </div>
                  </button>
                );
              })}

              {twoFactorError && (
                <div className="rounded-lg bg-bad-bg px-3 py-2 text-xs font-medium text-bad">{twoFactorError}</div>
              )}

              <DialogFooter className="pt-2">
                <Button type="button" variant="outline" onClick={() => setTwoFactorOpen(false)}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  disabled={setupLoading || (selectedMethod === "SMS_OTP" && !phoneNumber)}
                  onClick={() => void handleStartTwoFactorSetup()}
                >
                  {setupLoading ? (
                    <>
                      <Loader2 className="size-4 animate-spin" /> Preparing...
                    </>
                  ) : selectedMethod === "AUTHENTICATOR_APP" ? (
                    "Generate QR Code"
                  ) : (
                    "Send Verification Code"
                  )}
                </Button>
              </DialogFooter>
            </div>
          ) : (
            <form onSubmit={(e) => void handleVerifyTwoFactor(e)} className="grid gap-4 py-2">
              {setupData.method === "AUTHENTICATOR_APP" ? (
                <div className="grid gap-3 rounded-xl border border-border bg-muted/20 p-3.5 text-center">
                  {setupData.qrCodeDataUrl && (
                    <div className="mx-auto rounded-lg border border-border bg-white p-2">
                      <Image
                        src={setupData.qrCodeDataUrl}
                        alt="Authenticator App QR Code"
                        width={160}
                        height={160}
                        unoptimized
                        className="size-40 object-contain"
                      />
                    </div>
                  )}
                  <p className="text-xs text-muted-foreground">
                    Scan the QR code in your authenticator app or copy the setup key below:
                  </p>
                  {setupData.manualKey && (
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2 text-left">
                      <code className="truncate font-mono text-xs text-navy">{setupData.manualKey}</code>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 shrink-0 px-2 text-xs"
                        onClick={() => void handleCopyManualKey(setupData.manualKey ?? "")}
                      >
                        {copiedKey ? <Check className="size-3.5 text-good" /> : <Copy className="size-3.5" />}
                        {copiedKey ? "Copied" : "Copy"}
                      </Button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="grid gap-2 rounded-xl border border-border bg-muted/20 p-3.5 text-xs text-muted-foreground">
                  <p>
                    A 6-digit verification code was prepared for{" "}
                    <strong className="text-foreground">{setupData.destination}</strong> (valid for{" "}
                    {setupData.expiresInMinutes} minutes).
                  </p>
                </div>
              )}

              <div className="grid gap-1.5">
                <Label htmlFor="two-factor-code">6-digit verification code</Label>
                <Input
                  id="two-factor-code"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="000000"
                  value={verifyCode}
                  onChange={(e) => {
                    setVerifyCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                    if (twoFactorError) setTwoFactorError(null);
                  }}
                  className="text-center font-mono text-base tracking-[0.35em]"
                />
              </div>

              {twoFactorError && (
                <div className="rounded-lg bg-bad-bg px-3 py-2 text-xs font-medium text-bad">{twoFactorError}</div>
              )}

              <DialogFooter className="flex-wrap justify-between gap-2 sm:justify-between">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={setupLoading || verifying}
                  onClick={() => {
                    setSetupData(null);
                    setVerifyCode("");
                    setTwoFactorError(null);
                  }}
                >
                  Choose another method
                </Button>
                <div className="flex items-center gap-2">
                  {setupData.method !== "AUTHENTICATOR_APP" && (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={setupLoading || verifying}
                      onClick={() => void handleStartTwoFactorSetup(setupData.method)}
                    >
                      Resend
                    </Button>
                  )}
                  <Button type="submit" disabled={verifying || verifyCode.length !== 6}>
                    {verifying ? (
                      <>
                        <Loader2 className="size-4 animate-spin" /> Verifying...
                      </>
                    ) : (
                      "Verify & Enable"
                    )}
                  </Button>
                </div>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* ---------------- Change Password Drawer ---------------- */}
      <ChangePasswordDrawer
        open={passwordOpen}
        onOpenChange={setPasswordOpen}
        onPasswordChanged={(passwordChangedAt) => setToggles((prev) => ({ ...prev, passwordChangedAt }))}
        onSuccessToast={(msg) => showToast(msg, "success")}
      />

      {/* ---------------- Email / Phone Verification Dialog ---------------- */}
      <Dialog open={contactVerifyOpen} onOpenChange={setContactVerifyOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-navy">
              {contactChannel === "EMAIL" ? "Verify Email Address" : "Verify Phone Number"}
            </DialogTitle>
            <DialogDescription>
              {contactChannel === "EMAIL"
                ? "Enter the 6-digit verification code sent to your account email."
                : "Enter the 6-digit verification code sent via SMS to your mobile number."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={(e) => void handleVerifyContactSubmit(e)} className="grid gap-3 py-2">
            {contactSending && !contactSetup ? (
              <div className="flex items-center justify-center gap-2 rounded-xl border border-border bg-muted/20 p-4 text-xs text-muted-foreground">
                <Loader2 className="size-4 animate-spin text-navy" />
                Sending verification code...
              </div>
            ) : contactSetup ? (
              <div className="grid gap-2 rounded-xl border border-border bg-muted/20 p-3.5 text-xs text-muted-foreground">
                <p>
                  A 6-digit verification code was prepared for{" "}
                  <strong className="text-foreground">{contactSetup.destination}</strong> (valid for{" "}
                  {contactSetup.expiresInMinutes} minutes).
                </p>
              </div>
            ) : null}

            <div className="grid gap-1.5">
              <Label htmlFor="contact-verify-code">6-digit verification code</Label>
              <Input
                id="contact-verify-code"
                inputMode="numeric"
                maxLength={6}
                placeholder="000000"
                value={contactCode}
                onChange={(e) => {
                  setContactCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                  if (contactError) setContactError(null);
                }}
                className="text-center font-mono text-base tracking-[0.35em]"
              />
            </div>

            {contactError && (
              <div className="rounded-lg bg-bad-bg px-3 py-2 text-xs font-medium text-bad">{contactError}</div>
            )}

            <DialogFooter className="flex-wrap justify-between gap-2 pt-2 sm:justify-between">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={contactSending || contactVerifying}
                onClick={() => void handleSendContactVerification(contactChannel)}
              >
                {contactSending ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" /> Sending...
                  </>
                ) : (
                  "Resend code"
                )}
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  disabled={contactVerifying}
                  onClick={() => setContactVerifyOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={contactVerifying || contactSending}>
                  {contactVerifying ? (
                    <>
                      <Loader2 className="size-4 animate-spin" /> Verifying...
                    </>
                  ) : (
                    "Verify"
                  )}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ---------------- Deactivate Account Drawer ---------------- */}
      <DeactivateAccountDrawer
        open={deactivateOpen}
        onOpenChange={setDeactivateOpen}
        roleLabel="scholar"
        recordSummary="profile and records"
        onDeactivated={async () => {
          await logout();
        }}
        onSuccessToast={(msg) => showToast(msg, "success")}
      />

      {/* ---------------- Confirm Disable Setting Dialog ---------------- */}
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
