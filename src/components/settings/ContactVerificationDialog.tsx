"use client";

import { Loader2 } from "lucide-react";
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
  type ContactVerificationChannel,
  type ContactVerificationSetupResponse,
  type UserSettings,
  verifyContactVerification,
} from "@/lib/api/auth";

interface ContactVerificationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  channel: ContactVerificationChannel;
  setupData: ContactVerificationSetupResponse | null;
  sending: boolean;
  initialError?: string | null;
  onResend: () => Promise<void>;
  onVerified: (updated: UserSettings) => void;
  onSuccessToast?: (message: string) => void;
}

export function ContactVerificationDialog({
  open,
  onOpenChange,
  channel,
  setupData,
  sending,
  initialError = null,
  onResend,
  onVerified,
  onSuccessToast,
}: ContactVerificationDialogProps) {
  const [code, setCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const displayError = error ?? initialError;

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      setCode("");
      setError(null);
    }
    onOpenChange(nextOpen);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = code.trim();
    if (!/^\d{6}$/.test(trimmed)) {
      setError("Please enter the 6-digit verification code.");
      return;
    }

    setVerifying(true);
    setError(null);
    try {
      const updated = await verifyContactVerification(channel, trimmed);
      onVerified(updated);
      onOpenChange(false);
      const msg = channel === "EMAIL" ? "Email address verified successfully." : "Phone number verified successfully.";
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

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base font-bold text-navy">
            {channel === "EMAIL" ? "Verify Email Address" : "Verify Phone Number"}
          </DialogTitle>
          <DialogDescription>
            {setupData
              ? `Enter the 6-digit verification code sent to ${setupData.destination} (valid for ${setupData.expiresInMinutes} minutes).`
              : `Sending a 6-digit verification code to your ${channel === "EMAIL" ? "account email" : "mobile number"}...`}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => void handleSubmit(e)} className="grid gap-4 py-2">
          {setupData?.simulated && (
            <div className="rounded-xl border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
              Verification code generated in simulation mode. Check backend server logs if delivery is disabled in this
              environment.
            </div>
          )}

          <div className="grid gap-1.5">
            <Label htmlFor="contact-verify-code-input">6-digit verification code</Label>
            <Input
              id="contact-verify-code-input"
              inputMode="numeric"
              maxLength={6}
              placeholder="000000"
              value={code}
              onChange={(e) => {
                setCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                if (error) setError(null);
              }}
              className="text-center font-mono text-base tracking-[0.35em]"
            />
          </div>

          {displayError && (
            <div className="rounded-lg bg-bad-bg px-3 py-2 text-xs font-medium text-bad">{displayError}</div>
          )}

          <DialogFooter className="flex-wrap justify-between gap-2 pt-2 sm:justify-between">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={sending || verifying}
              onClick={() => void onResend()}
            >
              {sending ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" /> Sending...
                </>
              ) : (
                "Resend code"
              )}
            </Button>
            <div className="flex items-center gap-2">
              <Button type="button" variant="ghost" disabled={verifying} onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={verifying || sending}>
                {verifying ? (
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
  );
}
