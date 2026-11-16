"use client";

import { Check, Eye, EyeOff, KeyRound, Loader2, X } from "lucide-react";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { PasswordChecklist } from "@/app/(Authentication)/components/PasswordChecklist";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { changeMyPassword } from "@/lib/api/auth";
import { cn } from "@/lib/utils";
import { getPasswordError } from "@/lib/validation";

export function formatPasswordChangedText(passwordChangedAt: string | null): string {
  if (!passwordChangedAt) {
    return "Use a strong password you don't use elsewhere.";
  }
  const date = new Date(passwordChangedAt);
  if (Number.isNaN(date.getTime())) {
    return "Use a strong password you don't use elsewhere.";
  }
  return `Last changed on ${date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })}.`;
}

interface ChangePasswordDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPasswordChanged: (passwordChangedAt: string) => void;
  onSuccessToast?: (message: string) => void;
}

export function ChangePasswordDrawer({
  open,
  onOpenChange,
  onPasswordChanged,
  onSuccessToast,
}: ChangePasswordDrawerProps) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleOpenChange = (nextOpen: boolean) => {
    if (saving) return;
    if (nextOpen) {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setShowCurrentPassword(false);
      setShowNewPassword(false);
      setShowConfirmPassword(false);
      setError(null);
    }
    onOpenChange(nextOpen);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!currentPassword.trim()) {
      setError("Please enter your current password.");
      return;
    }

    const policyError = getPasswordError(newPassword);
    if (policyError) {
      setError(policyError);
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }

    if (currentPassword === newPassword) {
      setError("New password must be different from your current password.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const res = await changeMyPassword({
        current_password: currentPassword,
        new_password: newPassword,
      });
      onPasswordChanged(res.passwordChangedAt);
      onOpenChange(false);
      const msg = res.message || "Password updated successfully.";
      if (onSuccessToast) {
        onSuccessToast(msg);
      } else {
        toast.success(msg);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update password.");
    } finally {
      setSaving(false);
    }
  };

  const hasConfirm = confirmPassword.length > 0;
  const isConfirmMatch = hasConfirm && newPassword.length > 0 && confirmPassword === newPassword;
  const isConfirmMismatch = hasConfirm && confirmPassword !== newPassword;

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent side="right" className="w-full max-w-md! bg-slate-50 p-0 gap-0" showCloseButton={false}>
        <div className="bg-white px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-navy text-white shadow-xs">
              <KeyRound className="size-4.5" />
            </span>
            <div className="min-w-0">
              <SheetTitle className="text-base font-bold text-slate-900">Change Password</SheetTitle>
              <SheetDescription className="text-xs text-slate-500">
                Keep your account secure with a strong password.
              </SheetDescription>
            </div>
          </div>

          <SheetClose asChild>
            <button
              type="button"
              disabled={saving}
              aria-label="Close change password drawer"
              className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
            >
              <X className="size-5" />
            </button>
          </SheetClose>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-1 flex-col min-h-0">
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            <div className="grid gap-1.5">
              <Label htmlFor="drawer-current-password" className="text-sm font-semibold text-navy">
                Current password
              </Label>
              <div className="relative">
                <Input
                  id="drawer-current-password"
                  type={showCurrentPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your current password"
                  value={currentPassword}
                  onChange={(e) => {
                    setCurrentPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  className="bg-white pr-10"
                />
                <button
                  type="button"
                  aria-label={showCurrentPassword ? "Hide current password" : "Show current password"}
                  onClick={() => setShowCurrentPassword((v) => !v)}
                  className="absolute inset-y-0 right-2.5 inline-flex items-center text-muted-foreground hover:text-foreground"
                >
                  {showCurrentPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="drawer-new-password" className="text-sm font-semibold text-navy">
                New password
              </Label>
              <div className="relative">
                <Input
                  id="drawer-new-password"
                  type={showNewPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Enter your new password"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  className="bg-white pr-10"
                />
                <button
                  type="button"
                  aria-label={showNewPassword ? "Hide new password" : "Show new password"}
                  onClick={() => setShowNewPassword((v) => !v)}
                  className="absolute inset-y-0 right-2.5 inline-flex items-center text-muted-foreground hover:text-foreground"
                >
                  {showNewPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
              <PasswordChecklist password={newPassword} />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="drawer-confirm-password" className="text-sm font-semibold text-navy">
                Confirm new password
              </Label>
              <div className="relative">
                <Input
                  id="drawer-confirm-password"
                  type={showConfirmPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Re-enter your new password"
                  aria-invalid={isConfirmMismatch}
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  className={cn(
                    "bg-white pr-10 transition-colors",
                    isConfirmMismatch &&
                      "border-bad/80 focus-visible:border-bad focus-visible:ring-bad/30 dark:border-bad",
                    isConfirmMatch &&
                      "border-emerald-500/80 focus-visible:border-emerald-500 focus-visible:ring-emerald-500/30",
                  )}
                />
                <button
                  type="button"
                  aria-label={showConfirmPassword ? "Hide confirmation password" : "Show confirmation password"}
                  onClick={() => setShowConfirmPassword((v) => !v)}
                  className="absolute inset-y-0 right-2.5 inline-flex items-center text-muted-foreground hover:text-foreground"
                >
                  {showConfirmPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
              {isConfirmMismatch ? (
                <p className="text-[0.8rem] font-medium text-bad">Passwords do not match.</p>
              ) : isConfirmMatch ? (
                <p className="flex items-center gap-1 text-[0.8rem] font-medium text-emerald-600 dark:text-emerald-400">
                  <Check className="size-3.5" />
                  Passwords match.
                </p>
              ) : null}
            </div>

            {error && <div className="rounded-lg bg-bad-bg px-3 py-2 text-xs font-medium text-bad">{error}</div>}
          </div>

          <div className="shrink-0 border-t border-slate-200 bg-white px-6 py-3.5 flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => handleOpenChange(false)}
              className="h-10 text-sm text-navy"
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving} className="h-10 px-6 text-sm">
              {saving ? (
                <>
                  <Loader2 className="size-4 animate-spin" /> Updating...
                </>
              ) : (
                "Update Password"
              )}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
