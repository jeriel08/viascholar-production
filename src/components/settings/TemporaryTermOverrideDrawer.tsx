"use client";

import { CalendarClock, Loader2, X } from "lucide-react";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { ApiError } from "@/lib/api";
import { type AcademicTermSettings, updateAcademicTermSettings } from "@/lib/api/settings";

const SEMESTER_OPTIONS = ["1st Semester", "2nd Semester", "Summer", "3rd Trimester"] as const;

interface TemporaryTermOverrideDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialAcademicYear: string;
  initialSemester: string;
  initialExpiresAt: string;
  isOverrideActive: boolean;
  onSaved: (updated: AcademicTermSettings) => void;
}

export function TemporaryTermOverrideDrawer({
  open,
  onOpenChange,
  initialAcademicYear,
  initialSemester,
  initialExpiresAt,
  isOverrideActive,
  onSaved,
}: TemporaryTermOverrideDrawerProps) {
  const [manualAy, setManualAy] = useState(initialAcademicYear);
  const [manualSem, setManualSem] = useState(initialSemester || "1st Semester");
  const [manualExpires, setManualExpires] = useState(initialExpiresAt);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleOpenChange = (nextOpen: boolean) => {
    if (saving) return;
    if (nextOpen) {
      setManualAy(initialAcademicYear);
      setManualSem(initialSemester || "1st Semester");
      setManualExpires(initialExpiresAt);
      setError("");
    }
    onOpenChange(nextOpen);
  };

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;

    const trimmedAy = manualAy.trim();
    if (!/^\d{4}-\d{4}$/.test(trimmedAy)) {
      setError("Academic Year override must use YYYY-YYYY format (e.g. 2026-2027).");
      return;
    }
    const [y1, y2] = trimmedAy.split("-").map(Number);
    if (y2 !== y1 + 1) {
      setError("End year must immediately follow start year (e.g. 2026-2027).");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const updated = await updateAcademicTermSettings({
        manual_academic_year: trimmedAy,
        manual_semester: manualSem,
        manual_override_expires_at: manualExpires.trim() || null,
      });
      onSaved(updated);
      onOpenChange(false);
      toast.success("Manual Academic Term override saved.");
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Failed to save manual term override.";
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  async function handleClear() {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const updated = await updateAcademicTermSettings({
        manual_academic_year: null,
        manual_semester: null,
        manual_override_expires_at: null,
      });
      onSaved(updated);
      onOpenChange(false);
      toast.success("Reverted to automatic calendar-based Academic Year.");
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Failed to clear manual override.";
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent side="right" className="w-full max-w-md! bg-slate-50 p-0 gap-0" showCloseButton={false}>
        <div className="bg-white px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#0a4f42] text-white shadow-xs">
              <CalendarClock className="size-4.5" />
            </span>
            <div className="min-w-0">
              <SheetTitle className="text-base font-bold text-slate-900">Set Temporary Override</SheetTitle>
              <SheetDescription className="text-xs text-slate-500">
                Override the calendar-detected academic year and term temporarily.
              </SheetDescription>
            </div>
          </div>

          <SheetClose asChild>
            <button
              type="button"
              disabled={saving}
              aria-label="Close temporary override drawer"
              className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
            >
              <X className="size-5" />
            </button>
          </SheetClose>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-1 flex-col min-h-0">
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="drawer-override-ay" className="text-sm font-semibold text-navy">
                Academic Year
              </Label>
              <Input
                id="drawer-override-ay"
                value={manualAy}
                onChange={(e) => {
                  setManualAy(e.target.value);
                  if (error) setError("");
                }}
                placeholder="e.g. 2026-2027"
                disabled={saving}
                className="bg-white"
              />
              <p className="text-xs text-muted-foreground">Must use consecutive years in YYYY-YYYY format.</p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="drawer-override-sem" className="text-sm font-semibold text-navy">
                Semester / Term
              </Label>
              <Select value={manualSem} onValueChange={setManualSem} disabled={saving}>
                <SelectTrigger id="drawer-override-sem" className="w-full bg-white text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SEMESTER_OPTIONS.map((sem) => (
                    <SelectItem key={sem} value={sem}>
                      {sem}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="drawer-override-expires" className="text-sm font-semibold text-navy">
                Auto-Revert Date (Optional)
              </Label>
              <Input
                id="drawer-override-expires"
                type="date"
                value={manualExpires}
                onChange={(e) => setManualExpires(e.target.value)}
                disabled={saving}
                className="bg-white"
              />
              <p className="text-xs text-muted-foreground">
                Automatically falls back to calendar detection after this date.
              </p>
            </div>

            {error && (
              <p className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
                {error}
              </p>
            )}
          </div>

          <div className="shrink-0 border-t border-slate-200 bg-white px-6 py-3.5 flex flex-wrap items-center justify-between gap-2">
            <div>
              {isOverrideActive && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={saving}
                  onClick={() => void handleClear()}
                  className="text-xs text-destructive hover:text-destructive"
                >
                  Clear Override
                </Button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => handleOpenChange(false)}
                className="h-10 text-sm text-navy"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="h-10 bg-[#0a4f42] hover:bg-[#083c32] text-white px-5 text-sm"
              >
                {saving && <Loader2 className="size-4 mr-1.5 animate-spin" />}
                Save Manual Override
              </Button>
            </div>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
