"use client";

import { CheckCircle2, Loader2, Send } from "lucide-react";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import type { DeadlineComplianceItem } from "@/lib/api/deadlines";
import { batchEndorseCoordinatorEnrollments } from "@/lib/api/enrollment";

interface BatchEndorseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  verifiedItems: DeadlineComplianceItem[];
  academicYear: string;
  semester: string;
  onEndorsed: () => void;
}

const formatPhp = (val?: number | null) =>
  new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(Number(val) || 0);

export function BatchEndorseDialog({
  open,
  onOpenChange,
  verifiedItems,
  academicYear,
  semester,
  onEndorsed,
}: BatchEndorseDialogProps) {
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const enrollmentIds = verifiedItems
    .map((item) => item.submission?.enrollment_id)
    .filter((id): id is number => typeof id === "number" && id > 0);

  const totalAmount = verifiedItems.reduce(
    (sum, item) => sum + (Number(item.submission?.total_assessment) || 0),
    0,
  );

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting || enrollmentIds.length === 0) return;

    setSubmitting(true);
    setError("");
    try {
      const res = await batchEndorseCoordinatorEnrollments({
        enrollment_ids: enrollmentIds,
        coordinator_notes: notes.trim() || undefined,
      });
      toast.success(res.message);
      setNotes("");
      onOpenChange(false);
      onEndorsed();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to endorse batch to Grantor.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !submitting && onOpenChange(next)}>
      <DialogContent className="sm:max-w-lg rounded-2xl border-line bg-white">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#0a4f42]">
              <CheckCircle2 className="size-4.5" />
            </span>
            <div>
              <DialogTitle className="text-base font-bold text-navy">
                Endorse Verified Scholars to Grantor
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                A.Y. {academicYear} • {semester} — {enrollmentIds.length}{" "}
                {enrollmentIds.length === 1 ? "scholar" : "scholars"} ready for tuition disbursement
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          <div className="rounded-xl border border-line bg-[#FAF9F7] divide-y divide-line max-h-56 overflow-y-auto">
            {verifiedItems.map((item) => (
              <div key={item.row_key} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-navy truncate">{item.scholar.name}</p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {item.scholar.school_name}
                    {item.submission?.total_units ? ` · ${item.submission.total_units} units` : ""}
                  </p>
                </div>
                <span className="font-bold text-navy font-mono shrink-0">
                  {formatPhp(item.submission?.total_assessment)}
                </span>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs">
            <span className="font-semibold text-emerald-950">Total Verified Tuition Assessment</span>
            <span className="text-sm font-black text-[#0a4f42] font-mono">{formatPhp(totalAmount)}</span>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="batch-endorse-notes" className="text-xs font-semibold text-navy">
              Batch Endorsement Notes for Grantor (Optional)
            </Label>
            <Textarea
              id="batch-endorse-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="e.g. Verified first batch for 1st Semester..."
              className="text-xs resize-none"
            />
          </div>

          {error && <div className="rounded-lg bg-bad-bg px-3 py-2 text-xs font-medium text-bad">{error}</div>}

          <DialogFooter className="gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={submitting}
              onClick={() => onOpenChange(false)}
              className="h-9 rounded-lg text-xs"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={submitting || enrollmentIds.length === 0}
              className="h-9 rounded-lg bg-[#0a4f42] px-4 text-xs font-semibold text-white hover:bg-[#083c32] gap-1.5"
            >
              {submitting ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  Endorsing...
                </>
              ) : (
                <>
                  <Send className="size-3.5" />
                  Endorse {enrollmentIds.length} Scholar{enrollmentIds.length === 1 ? "" : "s"} to Grantor
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
