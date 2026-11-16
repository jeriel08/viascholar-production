"use client";

import { AlertTriangle, Loader2, X } from "lucide-react";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { deactivateMyAccount } from "@/lib/api/auth";

interface DeactivateAccountDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  roleLabel?: string;
  recordSummary?: string;
  onDeactivated: () => Promise<void> | void;
  onSuccessToast?: (message: string) => void;
}

export function DeactivateAccountDrawer({
  open,
  onOpenChange,
  roleLabel = "coordinator",
  recordSummary = "profile and review records",
  onDeactivated,
  onSuccessToast,
}: DeactivateAccountDrawerProps) {
  const [reason, setReason] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleOpenChange = (nextOpen: boolean) => {
    if (submitting) return;
    if (nextOpen) {
      setReason("");
      setConfirmText("");
      setError(null);
    }
    onOpenChange(nextOpen);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    if (confirmText.trim().toUpperCase() !== "DEACTIVATE") {
      setError('Please type "DEACTIVATE" to confirm.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const trimmedReason = reason.trim();
      const res = await deactivateMyAccount(trimmedReason ? { reason: trimmedReason } : {});
      onOpenChange(false);
      const msg = res.message || "Your account has been deactivated.";
      if (onSuccessToast) {
        onSuccessToast(msg);
      } else {
        toast.success(msg);
      }
      await onDeactivated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to deactivate account.");
    } finally {
      setSubmitting(false);
    }
  };

  const isConfirmed = confirmText.trim().toUpperCase() === "DEACTIVATE";

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent side="right" className="w-full max-w-md! bg-slate-50 p-0 gap-0" showCloseButton={false}>
        <div className="bg-white px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-bad-bg text-bad shadow-xs">
              <AlertTriangle className="size-4.5" />
            </span>
            <div className="min-w-0">
              <SheetTitle className="text-base font-bold text-slate-900">Deactivate Account</SheetTitle>
              <SheetDescription className="text-xs text-slate-500">
                Temporarily disable access to your account
              </SheetDescription>
            </div>
          </div>

          <SheetClose asChild>
            <button
              type="button"
              disabled={submitting}
              aria-label="Close deactivate account drawer"
              className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
            >
              <X className="size-5" />
            </button>
          </SheetClose>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-1 flex-col min-h-0">
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            <div className="rounded-xl border border-bad/25 bg-bad-bg/60 p-4 text-xs leading-relaxed text-bad">
              Your account status will be set to <strong>inactive</strong> and you will be signed out immediately. You
              will not be able to log in until an administrator reactivates your account. Your {roleLabel}{" "}
              {recordSummary} will remain intact and will not be archived.
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="drawer-deactivate-reason" className="text-sm font-semibold text-navy">
                Reason (optional)
              </Label>
              <Input
                id="drawer-deactivate-reason"
                type="text"
                maxLength={500}
                placeholder="Share why you are deactivating your account..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                disabled={submitting}
                className="bg-white"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="drawer-deactivate-confirm" className="text-sm font-semibold text-navy">
                Type <span className="font-bold text-bad">DEACTIVATE</span> to confirm
              </Label>
              <Input
                id="drawer-deactivate-confirm"
                type="text"
                autoComplete="off"
                placeholder="DEACTIVATE"
                value={confirmText}
                onChange={(e) => {
                  setConfirmText(e.target.value);
                  if (error) setError(null);
                }}
                disabled={submitting}
                className="bg-white"
              />
            </div>

            {error && <div className="rounded-lg bg-bad-bg px-3 py-2 text-xs font-medium text-bad">{error}</div>}
          </div>

          <div className="shrink-0 border-t border-slate-200 bg-white px-6 py-3.5 flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={submitting}
              className="h-10 text-sm text-navy"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="destructive"
              disabled={submitting || !isConfirmed}
              className="h-10 px-5 text-sm"
            >
              {submitting ? (
                <>
                  <Loader2 className="mr-1.5 size-4 animate-spin" /> Deactivating...
                </>
              ) : (
                "Deactivate Account"
              )}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
