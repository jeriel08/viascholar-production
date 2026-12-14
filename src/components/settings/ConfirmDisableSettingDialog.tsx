"use client";

import { AlertTriangle, Loader2, ShieldAlert } from "lucide-react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

export interface ConfirmDisableSettingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settingLabel: string;
  title?: string;
  description: string;
  tone?: "warning" | "destructive";
  confirmLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
}

/**
 * Reusable confirmation dialog displayed before turning off a user or system setting
 * so accidental clicks do not silently disable notifications, security, or policies.
 */
export function ConfirmDisableSettingDialog({
  open,
  onOpenChange,
  settingLabel,
  title,
  description,
  tone = "warning",
  confirmLabel = "Turn Off",
  cancelLabel = "Keep Enabled",
  loading = false,
  onConfirm,
}: ConfirmDisableSettingDialogProps) {
  const isDestructive = tone === "destructive";

  const handleOpenChange = (nextOpen: boolean) => {
    if (loading) return;
    onOpenChange(nextOpen);
  };

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent className="sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogMedia
            className={isDestructive ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-700"}
          >
            {isDestructive ? <ShieldAlert className="size-4" /> : <AlertTriangle className="size-4" />}
          </AlertDialogMedia>
          <AlertDialogTitle>{title ?? `Turn off ${settingLabel}?`}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={loading}>{cancelLabel}</AlertDialogCancel>
          <Button
            type="button"
            variant={isDestructive ? "destructive" : "default"}
            className={isDestructive ? undefined : "bg-amber-600 text-white hover:bg-amber-700"}
            disabled={loading}
            onClick={() => void onConfirm()}
          >
            {loading && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
            {loading ? "Turning off..." : confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
