"use client";

import { Check, Copy, Loader2, Mail, QrCode, Smartphone } from "lucide-react";
import Image from "next/image";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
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
import {
  initiateTwoFactorSetup,
  type TwoFactorMethod,
  type TwoFactorSetupResponse,
  type UserSettings,
  verifyTwoFactorSetup,
} from "@/lib/api/auth";

export const TWO_FACTOR_METHOD_LABELS: Record<TwoFactorMethod, string> = {
  EMAIL_OTP: "Email OTP",
  SMS_OTP: "SMS OTP",
  AUTHENTICATOR_APP: "Authenticator App",
};

interface TwoFactorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentTwoFactor: boolean;
  currentMethod: TwoFactorMethod | null;
  userEmail: string | null;
  phoneNumber?: string | null;
  allowSms?: boolean;
  onVerified: (updated: UserSettings) => void;
  onSuccessToast?: (message: string) => void;
  onErrorToast?: (message: string) => void;
}

export function TwoFactorDialog({
  open,
  onOpenChange,
  currentTwoFactor,
  currentMethod,
  userEmail,
  phoneNumber = null,
  allowSms = false,
  onVerified,
  onSuccessToast,
  onErrorToast,
}: TwoFactorDialogProps) {
  const [selectedMethod, setSelectedMethod] = useState<TwoFactorMethod>(currentMethod ?? "EMAIL_OTP");
  const [setupData, setSetupData] = useState<TwoFactorSetupResponse | null>(null);
  const [setupLoading, setSetupLoading] = useState(false);
  const [verifyCode, setVerifyCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      setSelectedMethod(currentMethod ?? "EMAIL_OTP");
      setSetupData(null);
      setVerifyCode("");
      setError(null);
      setCopiedKey(false);
    }
    onOpenChange(nextOpen);
  };

  const handleStartSetup = async (methodToStart: TwoFactorMethod = selectedMethod) => {
    if (methodToStart === "SMS_OTP" && !phoneNumber) {
      setError("Please add a mobile phone number in your profile before enabling SMS OTP.");
      return;
    }

    setSetupLoading(true);
    setError(null);
    try {
      const data = await initiateTwoFactorSetup(methodToStart);
      setSetupData(data);
      setVerifyCode("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start two-factor setup.");
    } finally {
      setSetupLoading(false);
    }
  };

  const handleVerify = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!setupData) return;

    const trimmed = verifyCode.trim();
    if (!/^\d{6}$/.test(trimmed)) {
      setError("Please enter the 6-digit verification code.");
      return;
    }

    setVerifying(true);
    setError(null);
    try {
      const updated = await verifyTwoFactorSetup(setupData.method, trimmed);
      onVerified(updated);
      onOpenChange(false);
      const msg = `Two-factor authentication enabled (${TWO_FACTOR_METHOD_LABELS[setupData.method]}).`;
      if (onSuccessToast) {
        onSuccessToast(msg);
      } else {
        toast.success(msg);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid verification code.");
    } finally {
      setVerifying(false);
    }
  };

  const handleCopyKey = async (key: string) => {
    try {
      await navigator.clipboard.writeText(key);
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 2000);
    } catch {
      const msg = "Unable to copy key to clipboard.";
      if (onErrorToast) {
        onErrorToast(msg);
      } else {
        toast.error(msg);
      }
    }
  };

  const options = [
    {
      id: "EMAIL_OTP" as const,
      title: "Email OTP",
      desc: userEmail ? `Send a 6-digit code to ${userEmail}` : "Send a 6-digit code to your account email",
      icon: Mail,
      disabled: false,
    },
    ...(allowSms
      ? [
          {
            id: "SMS_OTP" as const,
            title: "SMS OTP",
            desc: phoneNumber
              ? `Send a 6-digit text code to ${phoneNumber}`
              : "Add a mobile phone number in your profile first",
            icon: Smartphone,
            disabled: !phoneNumber,
          },
        ]
      : []),
    {
      id: "AUTHENTICATOR_APP" as const,
      title: "Authenticator App",
      desc: "Scan a QR code with Google Authenticator, Authy, or 1Password",
      icon: QrCode,
      disabled: false,
    },
  ];

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base font-bold text-navy">
            {currentTwoFactor ? "Change Two-Factor Method" : "Enable Two-Factor Authentication"}
          </DialogTitle>
          <DialogDescription>
            {setupData
              ? "Enter the 6-digit verification code to confirm your setup."
              : "Choose how you would like to receive your verification codes."}
          </DialogDescription>
        </DialogHeader>

        {!setupData ? (
          <div className="grid gap-3 py-2">
            {options.map((option) => {
              const Icon = option.icon;
              const isSelected = selectedMethod === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  disabled={option.disabled || setupLoading}
                  onClick={() => {
                    setSelectedMethod(option.id);
                    setError(null);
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
                      {currentTwoFactor && currentMethod === option.id && (
                        <span className="rounded-full bg-[#EDF7F0] px-2 py-0.5 text-[11px] font-semibold text-[#2E6F40]">
                          Active
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">{option.desc}</p>
                  </div>
                </button>
              );
            })}

            {error && <div className="rounded-lg bg-bad-bg px-3 py-2 text-xs font-medium text-bad">{error}</div>}

            <DialogFooter className="pt-2">
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button
                type="button"
                disabled={setupLoading || (selectedMethod === "SMS_OTP" && !phoneNumber)}
                onClick={() => void handleStartSetup(selectedMethod)}
              >
                {setupLoading ? (
                  <>
                    <Loader2 className="size-4 animate-spin" /> Setting up...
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
          <form onSubmit={(e) => void handleVerify(e)} className="grid gap-4 py-2">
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
                      onClick={() => void handleCopyKey(setupData.manualKey ?? "")}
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
                  if (error) setError(null);
                }}
                className="text-center font-mono text-base tracking-[0.35em]"
              />
            </div>

            {error && <div className="rounded-lg bg-bad-bg px-3 py-2 text-xs font-medium text-bad">{error}</div>}

            <DialogFooter className="flex-wrap justify-between gap-2 sm:justify-between">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={setupLoading || verifying}
                onClick={() => {
                  setSetupData(null);
                  setVerifyCode("");
                  setError(null);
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
                    onClick={() => void handleStartSetup(setupData.method)}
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
  );
}
