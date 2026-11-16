"use client";

import { ArrowLeftRight, FileUp, Loader2, Mail, X } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import { type AcademicChangeType, submitAcademicChangeRequest } from "@/lib/api/baseline";
import { type AcademicProgram, listAcademicPrograms, listSchools, type School } from "@/lib/api/settings";

const OTHER_VALUE = "__OTHER__";
const SEMESTER_OPTIONS = ["1st Semester", "2nd Semester", "Summer", "3rd Trimester"] as const;

interface RequestAcademicChangeDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentCourse?: string | null;
  currentSchool?: string | null;
  onSubmitted: () => void;
}

export function RequestAcademicChangeDrawer({
  open,
  onOpenChange,
  currentCourse,
  currentSchool,
  onSubmitted,
}: RequestAcademicChangeDrawerProps) {
  const [changeType, setChangeType] = useState<AcademicChangeType>("PROGRAM_SHIFT");
  const [programs, setPrograms] = useState<AcademicProgram[]>([]);
  const [schools, setSchools] = useState<School[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(false);

  const [selectedProgramId, setSelectedProgramId] = useState<string>("");
  const [customCourse, setCustomCourse] = useState("");
  const [selectedSchoolId, setSelectedSchoolId] = useState<string>("");
  const [customSchool, setCustomSchool] = useState("");
  const [effectiveAy, setEffectiveAy] = useState("");
  const [effectiveSem, setEffectiveSem] = useState("");
  const [reason, setReason] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoadingCatalog(true);
    Promise.allSettled([listAcademicPrograms(true), listSchools(true)])
      .then(([progRes, schoolRes]) => {
        if (cancelled) return;
        if (progRes.status === "fulfilled") setPrograms(progRes.value || []);
        if (schoolRes.status === "fulfilled") setSchools(schoolRes.value || []);
      })
      .finally(() => {
        if (!cancelled) setLoadingCatalog(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  const handleOpenChange = (nextOpen: boolean) => {
    if (submitting) return;
    if (nextOpen) {
      setChangeType("PROGRAM_SHIFT");
      setSelectedProgramId("");
      setCustomCourse("");
      setSelectedSchoolId("");
      setCustomSchool("");
      setEffectiveAy("");
      setEffectiveSem("");
      setReason("");
      setFile(null);
      setError(null);
    }
    onOpenChange(nextOpen);
  };

  const includesProgram = changeType === "PROGRAM_SHIFT" || changeType === "BOTH";
  const includesSchool = changeType === "SCHOOL_TRANSFER" || changeType === "BOTH";

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;

    if (includesProgram) {
      if (!selectedProgramId) {
        setError("Please select your target academic program.");
        return;
      }
      if (selectedProgramId === OTHER_VALUE && !customCourse.trim()) {
        setError("Please enter the name of your new degree program.");
        return;
      }
    }

    if (includesSchool) {
      if (!selectedSchoolId) {
        setError("Please select your target school.");
        return;
      }
      if (selectedSchoolId === OTHER_VALUE && !customSchool.trim()) {
        setError("Please enter the name of your new school.");
        return;
      }
    }

    if (reason.trim().length < 10) {
      setError("Please write a brief explanation (at least 10 characters).");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await submitAcademicChangeRequest({
        change_type: changeType,
        requested_program_id:
          includesProgram && selectedProgramId && selectedProgramId !== OTHER_VALUE
            ? Number(selectedProgramId)
            : undefined,
        requested_course_of_study:
          includesProgram && selectedProgramId === OTHER_VALUE ? customCourse.trim() : undefined,
        requested_school_id:
          includesSchool && selectedSchoolId && selectedSchoolId !== OTHER_VALUE ? Number(selectedSchoolId) : undefined,
        requested_school_name: includesSchool && selectedSchoolId === OTHER_VALUE ? customSchool.trim() : undefined,
        effective_academic_year: effectiveAy.trim() || undefined,
        effective_semester: effectiveSem || undefined,
        reason: reason.trim(),
        file,
      });

      toast.success("Request sent to the Grantor (CC: Scholarship Coordinator).");
      onOpenChange(false);
      onSubmitted();
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Failed to submit academic change request.";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent side="right" className="w-full max-w-lg! bg-slate-50 p-0 gap-0" showCloseButton={false}>
        <div className="bg-white px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-navy text-white shadow-xs">
              <ArrowLeftRight className="size-4.5" />
            </span>
            <div className="min-w-0">
              <SheetTitle className="text-base font-bold text-slate-900">Request Program / School Change</SheetTitle>
              <SheetDescription className="text-xs text-slate-500">
                Submit your request directly to the Grantor (Coordinator is CC&apos;d automatically).
              </SheetDescription>
            </div>
          </div>

          <SheetClose asChild>
            <button
              type="button"
              disabled={submitting}
              aria-label="Close request drawer"
              className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
            >
              <X className="size-5" />
            </button>
          </SheetClose>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-1 flex-col min-h-0">
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {/* Recipient Notice */}
            <div className="flex items-start gap-2.5 rounded-xl border border-navy/15 bg-white p-3.5 text-xs">
              <Mail className="size-4 text-navy shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-semibold text-navy">To: Grantor · CC: Scholarship Coordinator</p>
                <p className="text-muted-foreground leading-relaxed">
                  Once the Grantor confirms your request, your profile updates and your prospectus unlocks so you can
                  upload your updated curriculum.
                </p>
              </div>
            </div>

            {/* Current Assignment Snapshot */}
            <div className="rounded-xl border border-border bg-white p-3.5 space-y-1.5 text-xs">
              <p className="font-semibold text-muted-foreground uppercase tracking-wide text-[10px]">
                Current Registered Details
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <span className="text-muted-foreground">Program:</span>{" "}
                  <strong className="text-navy">{currentCourse || "Not set"}</strong>
                </div>
                <div>
                  <span className="text-muted-foreground">School:</span>{" "}
                  <strong className="text-navy">{currentSchool || "Not set"}</strong>
                </div>
              </div>
            </div>

            {/* Request Type */}
            <div className="space-y-1.5">
              <Label className="text-sm font-semibold text-navy">What would you like to change?</Label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { value: "PROGRAM_SHIFT", label: "Shift Program" },
                    { value: "SCHOOL_TRANSFER", label: "Transfer School" },
                    { value: "BOTH", label: "Both" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={submitting}
                    onClick={() => {
                      setChangeType(opt.value);
                      if (error) setError(null);
                    }}
                    className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all cursor-pointer ${
                      changeType === opt.value
                        ? "border-navy bg-navy text-white shadow-xs"
                        : "border-border bg-white text-navy hover:bg-tint"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Target Program */}
            {includesProgram && (
              <div className="space-y-2">
                <Label htmlFor="shift-target-program" className="text-sm font-semibold text-navy">
                  New Degree Program <span className="text-bad">*</span>
                </Label>
                <Select
                  value={selectedProgramId}
                  onValueChange={(v) => {
                    setSelectedProgramId(v);
                    if (error) setError(null);
                  }}
                  disabled={submitting || loadingCatalog}
                >
                  <SelectTrigger id="shift-target-program" className="w-full bg-white text-sm">
                    <SelectValue placeholder={loadingCatalog ? "Loading programs..." : "Select target program"} />
                  </SelectTrigger>
                  <SelectContent>
                    {programs.map((p) => (
                      <SelectItem key={p.program_id} value={String(p.program_id)}>
                        {p.program_code ? `${p.program_code} — ` : ""}
                        {p.program_name}
                      </SelectItem>
                    ))}
                    <SelectItem value={OTHER_VALUE}>Other / Not listed above</SelectItem>
                  </SelectContent>
                </Select>

                {selectedProgramId === OTHER_VALUE && (
                  <Input
                    value={customCourse}
                    onChange={(e) => {
                      setCustomCourse(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="Enter full program name (e.g. BS Accountancy)"
                    disabled={submitting}
                    className="bg-white"
                  />
                )}
              </div>
            )}

            {/* Target School */}
            {includesSchool && (
              <div className="space-y-2">
                <Label htmlFor="shift-target-school" className="text-sm font-semibold text-navy">
                  New School / Institution <span className="text-bad">*</span>
                </Label>
                <Select
                  value={selectedSchoolId}
                  onValueChange={(v) => {
                    setSelectedSchoolId(v);
                    if (error) setError(null);
                  }}
                  disabled={submitting || loadingCatalog}
                >
                  <SelectTrigger id="shift-target-school" className="w-full bg-white text-sm">
                    <SelectValue placeholder={loadingCatalog ? "Loading schools..." : "Select target school"} />
                  </SelectTrigger>
                  <SelectContent>
                    {schools.map((sch) => (
                      <SelectItem key={sch.school_id} value={String(sch.school_id)}>
                        {sch.school_name}
                      </SelectItem>
                    ))}
                    <SelectItem value={OTHER_VALUE}>Other / Not listed above</SelectItem>
                  </SelectContent>
                </Select>

                {selectedSchoolId === OTHER_VALUE && (
                  <Input
                    value={customSchool}
                    onChange={(e) => {
                      setCustomSchool(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="Enter full institution name"
                    disabled={submitting}
                    className="bg-white"
                  />
                )}
              </div>
            )}

            {/* Optional Effective Term */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="shift-effective-ay" className="text-xs font-semibold text-navy">
                  Effective Academic Year (Optional)
                </Label>
                <Input
                  id="shift-effective-ay"
                  placeholder="e.g. 2026-2027"
                  value={effectiveAy}
                  onChange={(e) => setEffectiveAy(e.target.value)}
                  disabled={submitting}
                  className="bg-white text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="shift-effective-sem" className="text-xs font-semibold text-navy">
                  Effective Semester (Optional)
                </Label>
                <Select value={effectiveSem} onValueChange={setEffectiveSem} disabled={submitting}>
                  <SelectTrigger id="shift-effective-sem" className="w-full bg-white text-sm">
                    <SelectValue placeholder="Select semester" />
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
            </div>

            {/* Reason */}
            <div className="space-y-1.5">
              <Label htmlFor="shift-reason" className="text-sm font-semibold text-navy">
                Message / Reason to Grantor <span className="text-bad">*</span>
              </Label>
              <Textarea
                id="shift-reason"
                rows={4}
                maxLength={2000}
                placeholder="Explain why you are requesting to shift programs or transfer schools, and how it aligns with your scholarship timeline..."
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  if (error) setError(null);
                }}
                disabled={submitting}
                className="bg-white text-sm"
              />
            </div>

            {/* Optional Supporting Attachment */}
            <div className="space-y-1.5">
              <Label htmlFor="shift-supporting-file" className="text-xs font-semibold text-navy">
                Supporting Document (Optional)
              </Label>
              <label
                htmlFor="shift-supporting-file"
                className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-line bg-white px-4 py-3 text-xs cursor-pointer hover:bg-tint/50 transition-colors"
              >
                <span className="flex items-center gap-2 text-muted-foreground min-w-0">
                  <FileUp className="size-4 text-navy shrink-0" />
                  <span className="truncate">
                    {file ? file.name : "Attach shifting endorsement or evaluation sheet (PDF/Image, optional)"}
                  </span>
                </span>
                {file && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setFile(null);
                    }}
                    className="text-bad font-semibold shrink-0 hover:underline"
                  >
                    Remove
                  </button>
                )}
              </label>
              <input
                id="shift-supporting-file"
                type="file"
                accept=".pdf,image/png,image/jpeg,image/webp"
                className="sr-only"
                disabled={submitting}
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </div>

            {error && <div className="rounded-lg bg-bad-bg px-3 py-2 text-xs font-medium text-bad">{error}</div>}
          </div>

          <div className="shrink-0 border-t border-slate-200 bg-white px-6 py-3.5 flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={() => handleOpenChange(false)}
              className="h-10 text-sm text-navy"
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting} className="h-10 px-5 text-sm">
              {submitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" /> Sending Request...
                </>
              ) : (
                "Send to Grantor (CC Coordinator)"
              )}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
