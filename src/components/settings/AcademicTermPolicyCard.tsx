"use client";

import { CalendarClock, Loader2, ShieldAlert, ShieldCheck, Sparkles, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { useSocketEvent } from "@/contexts/SocketContext";
import { ApiError } from "@/lib/api";
import { type AcademicTermSettings, getAcademicTermSettings, updateAcademicTermSettings } from "@/lib/api/settings";

const MONTH_OPTIONS = [
  { value: "1", label: "January" },
  { value: "2", label: "February" },
  { value: "3", label: "March" },
  { value: "4", label: "April" },
  { value: "5", label: "May" },
  { value: "6", label: "June" },
  { value: "7", label: "July (Recommended)" },
  { value: "8", label: "August" },
  { value: "9", label: "September" },
  { value: "10", label: "October" },
  { value: "11", label: "November" },
  { value: "12", label: "December" },
];

const SEMESTER_OPTIONS = ["1st Semester", "2nd Semester", "Summer", "3rd Trimester"] as const;

interface AcademicTermPolicyCardProps {
  canEdit?: boolean;
  className?: string;
}

export function AcademicTermPolicyCard({ canEdit = true, className = "" }: AcademicTermPolicyCardProps) {
  const [term, setTerm] = useState<AcademicTermSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [rolloverMonth, setRolloverMonth] = useState("7");
  const [manualAy, setManualAy] = useState("");
  const [manualSem, setManualSem] = useState("1st Semester");
  const [manualExpires, setManualExpires] = useState("");
  const [showOverrideForm, setShowOverrideForm] = useState(false);
  const [formError, setFormError] = useState("");

  const syncFromServer = useCallback((data: AcademicTermSettings) => {
    setTerm(data);
    setRolloverMonth(String(data.ay_rollover_month ?? 7));
    setManualAy(data.manual_academic_year ?? "");
    setManualSem(data.manual_semester ?? data.effective_semester ?? "1st Semester");
    setManualExpires(data.manual_override_expires_at ?? "");
    setShowOverrideForm(Boolean(data.is_manual_override_active));
  }, []);

  const loadTerm = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getAcademicTermSettings();
      syncFromServer(data);
    } catch (err) {
      console.error("Failed to fetch academic term policy:", err);
    } finally {
      setLoading(false);
    }
  }, [syncFromServer]);

  useEffect(() => {
    loadTerm();
  }, [loadTerm]);

  useSocketEvent<AcademicTermSettings>("settings:academic_term_updated", (updated) => {
    if (updated) {
      syncFromServer(updated);
    }
  });

  async function handleToggleStrictMode(nextValue: boolean) {
    if (!canEdit || saving) return;
    setSaving(true);
    setFormError("");
    try {
      const updated = await updateAcademicTermSettings({
        strict_active_term_policy: nextValue,
      });
      syncFromServer(updated);
      toast.success(
        nextValue
          ? "Strict Active-Term Policy enabled (outdated enrollment uploads blocked)."
          : "Simulation / Multi-Year Testing Mode enabled (past AY uploads allowed).",
      );
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Failed to update academic term policy.";
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveRollover(nextMonthStr: string) {
    setRolloverMonth(nextMonthStr);
    if (!canEdit || saving) return;
    const monthNum = Number(nextMonthStr);
    if (!Number.isInteger(monthNum) || monthNum < 1 || monthNum > 12) return;
    setSaving(true);
    setFormError("");
    try {
      const updated = await updateAcademicTermSettings({
        ay_rollover_month: monthNum,
      });
      syncFromServer(updated);
      toast.success("Academic Year rollover schedule updated.");
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Failed to update rollover month.";
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveOverride() {
    if (!canEdit || saving) return;
    const trimmedAy = manualAy.trim();
    if (!/^\d{4}-\d{4}$/.test(trimmedAy)) {
      setFormError("Academic Year override must use YYYY-YYYY format (e.g. 2026-2027).");
      return;
    }
    const [y1, y2] = trimmedAy.split("-").map(Number);
    if (y2 !== y1 + 1) {
      setFormError("End year must immediately follow start year (e.g. 2026-2027).");
      return;
    }

    setSaving(true);
    setFormError("");
    try {
      const updated = await updateAcademicTermSettings({
        manual_academic_year: trimmedAy,
        manual_semester: manualSem,
        manual_override_expires_at: manualExpires.trim() || null,
      });
      syncFromServer(updated);
      toast.success("Manual Academic Term override saved.");
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Failed to save manual term override.";
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  async function handleClearOverride() {
    if (!canEdit || saving) return;
    setSaving(true);
    setFormError("");
    try {
      const updated = await updateAcademicTermSettings({
        manual_academic_year: null,
        manual_semester: null,
        manual_override_expires_at: null,
      });
      syncFromServer(updated);
      setShowOverrideForm(false);
      toast.success("Reverted to automatic calendar-based Academic Year.");
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Failed to clear manual override.";
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  const strictOn = term?.strict_active_term_policy ?? true;

  return (
    <Card className={`rounded-[18px]! shadow-va-sm border-border/80 ${className}`}>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#0a4f42] text-white shadow-xs">
              <CalendarClock className="size-5" />
            </span>
            <div>
              <CardTitle className="text-lg!">Academic Year Lifecycle &amp; Enrollment Policy</CardTitle>
              <CardDescription className="text-sm!">
                Automatically tracks active school years without resetting on January 1.
              </CardDescription>
            </div>
          </div>

          {term && (
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant="outline"
                className="h-7 rounded-full border-[#0a4f42]/30 bg-[#0a4f42]/5 px-3 text-xs font-semibold text-[#0a4f42]"
              >
                {term.effective_academic_year} · {term.effective_semester}
              </Badge>
              <Badge variant="secondary" className="h-7 rounded-full px-2.5 text-[11px] font-medium">
                {term.is_manual_override_active ? "Manual Override" : "Auto Calendar"}
              </Badge>
            </div>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {loading && !term ? (
          <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            <span>Loading active academic term configuration...</span>
          </div>
        ) : (
          <>
            {formError && (
              <p className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
                {formError}
              </p>
            )}

            {/* Strict Active-Term Anti-Cheat Toggle */}
            <div
              className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border p-4 transition-colors ${
                strictOn ? "border-emerald-200 bg-emerald-50/60" : "border-amber-200 bg-amber-50/70"
              }`}
            >
              <div className="flex items-start gap-3">
                {strictOn ? (
                  <ShieldCheck className="size-5 shrink-0 text-emerald-700 mt-0.5" />
                ) : (
                  <ShieldAlert className="size-5 shrink-0 text-amber-700 mt-0.5" />
                )}
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold text-foreground">Strict Active Academic Year Policy</p>
                    <Badge
                      variant={strictOn ? "default" : "outline"}
                      className={`h-5 px-2 text-[10px] font-bold uppercase ${
                        strictOn ? "bg-emerald-700 text-white" : "border-amber-400 bg-amber-100 text-amber-900"
                      }`}
                    >
                      {strictOn ? "Production Guard ON" : "Testing / Multi-Year OFF"}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                    {strictOn
                      ? `Blocks scholars from uploading outdated COR or Assessment forms (e.g. AY 2024-2025 while active cycle is AY ${term?.effective_academic_year}). Note: Applicant Form 9/TOR and historical credit backfill are never blocked.`
                      : "Multi-year simulation mode is active. Scholars can upload sequential terms (1st Year through Graduation) across any school year for QA and final defense demos. COR vs. Assessment mismatch flags still apply."}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-center">
                <span className="text-xs font-semibold text-foreground">{strictOn ? "Enabled" : "Disabled"}</span>
                <Switch
                  checked={strictOn}
                  disabled={!canEdit || saving}
                  onCheckedChange={handleToggleStrictMode}
                  aria-label="Toggle Strict Active Academic Year Policy"
                />
              </div>
            </div>

            {/* Automatic Rollover Month */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center rounded-xl border border-border/70 bg-muted/20 p-4">
              <div className="sm:col-span-7 space-y-1">
                <Label className="text-xs font-bold uppercase tracking-wide text-foreground">
                  Automatic School Year Rollover Month
                </Label>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Jan–May stays in the ongoing Academic Year (e.g. AY 2026–2027) and rolls to the next AY automatically
                  on the 1st of this month—even if staff forgets to update settings.
                </p>
                {term?.in_transition_window && (
                  <p className="text-[11px] font-medium text-emerald-700 flex items-center gap-1 pt-0.5">
                    <Sparkles className="size-3.5" />
                    Pre-rollover transition window active: accepting both {term.valid_academic_years.join(" & ")}.
                  </p>
                )}
              </div>
              <div className="sm:col-span-5">
                <Select value={rolloverMonth} onValueChange={handleSaveRollover} disabled={!canEdit || saving}>
                  <SelectTrigger className="h-10 bg-white text-xs font-semibold">
                    <SelectValue placeholder="Select rollover month" />
                  </SelectTrigger>
                  <SelectContent>
                    {MONTH_OPTIONS.map((m) => (
                      <SelectItem key={m.value} value={m.value} className="text-xs">
                        {m.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Optional Expiring Manual Override */}
            <Separator />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-muted-foreground">
                {term?.is_manual_override_active ? (
                  <span>
                    Manual override active: <strong>{term.manual_academic_year}</strong> ({term.manual_semester})
                    {term.manual_override_expires_at ? ` · auto-reverts after ${term.manual_override_expires_at}` : ""}
                  </span>
                ) : (
                  <span>
                    Auto-detected term: <strong>{term?.auto_academic_year}</strong> ({term?.auto_semester})
                  </span>
                )}
              </div>

              {canEdit && (
                <div className="flex items-center gap-2">
                  {term?.is_manual_override_active && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={saving}
                      onClick={handleClearOverride}
                      className="h-8 text-xs text-destructive hover:text-destructive"
                    >
                      <X className="size-3.5 mr-1" />
                      Clear Override
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowOverrideForm((v) => !v)}
                    className="h-8 text-xs"
                  >
                    {showOverrideForm ? "Hide Override" : "Set Temporary Override"}
                  </Button>
                </div>
              )}
            </div>

            {canEdit && showOverrideForm && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-border bg-white p-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Academic Year</Label>
                  <Input
                    value={manualAy}
                    onChange={(e) => setManualAy(e.target.value)}
                    placeholder="e.g. 2026-2027"
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Semester</Label>
                  <Select value={manualSem} onValueChange={setManualSem}>
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SEMESTER_OPTIONS.map((sem) => (
                        <SelectItem key={sem} value={sem} className="text-xs">
                          {sem}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Auto-Revert Date (Optional)</Label>
                  <Input
                    type="date"
                    value={manualExpires}
                    onChange={(e) => setManualExpires(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="sm:col-span-3 flex justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    size="sm"
                    disabled={saving}
                    onClick={handleSaveOverride}
                    className="h-8.5 bg-[#0a4f42] hover:bg-[#083c32] text-white text-xs px-4"
                  >
                    {saving && <Loader2 className="size-3.5 mr-1.5 animate-spin" />}
                    Save Manual Override
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
