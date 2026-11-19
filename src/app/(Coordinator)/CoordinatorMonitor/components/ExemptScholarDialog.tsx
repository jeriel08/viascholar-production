"use client";

import { Loader2, ShieldOff } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import { type DeadlineComplianceItem, exemptScholarDeadline } from "@/lib/api/deadlines";

const PRESET_REASONS = [
  "Not enrolled for Summer term",
  "On approved Leave of Absence (LOA)",
  "Already completed required coursework / graduating",
] as const;

interface ExemptScholarDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: DeadlineComplianceItem | null;
  onSaved: () => void;
}

export function ExemptScholarDialog({ open, onOpenChange, item, onSaved }: ExemptScholarDialogProps) {
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setReason("");
    }
  }, [open]);

  if (!item) return null;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await exemptScholarDeadline({
        deadline_id: item.deadline_id,
        scholar_profile_id: item.scholar.profile_id,
        reason: reason.trim() || undefined,
      });
      toast.success(`${item.scholar.name} marked as exempt for this deadline.`);
      onOpenChange(false);
      onSaved();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to save exemption.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md rounded-2xl border-line bg-white">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-tint text-navy">
              <ShieldOff className="size-4.5" />
            </span>
            <div>
              <DialogTitle className="text-base font-bold text-navy">Mark Exempt / Not Applicable</DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Exclude <strong>{item.scholar.name}</strong> from overdue alerts for{" "}
                <strong>{item.requirement_label}</strong>.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3 pt-1">
          <div className="flex flex-wrap gap-1.5">
            {PRESET_REASONS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setReason(preset)}
                className="rounded-full border border-line bg-[#FAF9F7] px-2.5 py-1 text-[11px] font-medium text-navy hover:bg-tint transition-colors"
              >
                {preset}
              </button>
            ))}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="exempt-reason" className="text-xs font-semibold text-navy">
              Reason (Optional)
            </Label>
            <Textarea
              id="exempt-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              placeholder="e.g. Not enrolled for Summer classes, on LOA..."
              className="text-xs resize-none"
            />
          </div>

          <DialogFooter className="gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={saving}
              onClick={() => onOpenChange(false)}
              className="h-9 rounded-lg text-xs"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={saving}
              className="h-9 rounded-lg bg-navy text-xs font-semibold text-white hover:bg-navy/90 gap-1.5"
            >
              {saving ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  Saving...
                </>
              ) : (
                "Confirm Exemption"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
