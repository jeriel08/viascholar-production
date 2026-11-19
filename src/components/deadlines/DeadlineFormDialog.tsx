"use client";

import { CalendarClock, Loader2 } from "lucide-react";
import { type FormEvent, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import {
  createDeadline,
  type DeadlineRequirementType,
  type SubmissionDeadline,
  updateDeadline,
} from "@/lib/api/deadlines";
import { getAcademicTermSettings, listSchools, type School } from "@/lib/api/settings";

const ALL_SCHOOLS_VALUE = "__ALL_SCHOOLS__";
const SEMESTER_OPTIONS = ["1st Semester", "2nd Semester", "Summer", "3rd Semester"] as const;

interface DeadlineFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingDeadline?: SubmissionDeadline | null;
  defaultRequirementType?: DeadlineRequirementType;
  defaultAcademicYear?: string;
  defaultSemester?: string;
  academicYearOptions?: string[];
  onSaved: () => void;
}

export function DeadlineFormDialog({
  open,
  onOpenChange,
  editingDeadline,
  defaultRequirementType = "ENROLLMENT",
  defaultAcademicYear = "",
  defaultSemester = "",
  academicYearOptions,
  onSaved,
}: DeadlineFormDialogProps) {
  const isEditing = Boolean(editingDeadline);

  const [requirementType, setRequirementType] = useState<DeadlineRequirementType>(defaultRequirementType);
  const [academicYear, setAcademicYear] = useState(defaultAcademicYear);
  const [semester, setSemester] = useState(defaultSemester || "1st Semester");
  const [schoolId, setSchoolId] = useState<string>(ALL_SCHOOLS_VALUE);
  const [dueDate, setDueDate] = useState("");
  const [graceDays, setGraceDays] = useState("0");
  const [isOptionalTerm, setIsOptionalTerm] = useState(false);
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [notifyScholars, setNotifyScholars] = useState(true);

  const [schools, setSchools] = useState<School[]>([]);
  const [validAys, setValidAys] = useState<string[]>([]);
  const [activeAy, setActiveAy] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    let active = true;

    Promise.allSettled([listSchools(true), getAcademicTermSettings()]).then(([schoolsRes, termRes]) => {
      if (!active) return;
      if (schoolsRes.status === "fulfilled") {
        setSchools(
          (schoolsRes.value || []).filter(
            (s) => s.is_active && !/deped|high\s*school|senior\s*high/i.test(s.school_name),
          ),
        );
      }
      if (termRes.status === "fulfilled" && termRes.value) {
        setValidAys(termRes.value.valid_academic_years || []);
        setActiveAy(termRes.value.effective_academic_year || "");
        if (!editingDeadline) {
          setAcademicYear((prev) => prev || defaultAcademicYear || termRes.value.effective_academic_year);
          setSemester((prev) => {
            const resolved = defaultSemester || termRes.value.effective_semester || prev || "1st Semester";
            setIsOptionalTerm(resolved === "Summer");
            return resolved;
          });
        }
      }
    });

    if (editingDeadline) {
      setRequirementType(editingDeadline.requirement_type);
      setAcademicYear(editingDeadline.academic_year);
      setSemester(editingDeadline.semester);
      setSchoolId(editingDeadline.school_id ? String(editingDeadline.school_id) : ALL_SCHOOLS_VALUE);
      setDueDate(editingDeadline.due_date ? editingDeadline.due_date.slice(0, 10) : "");
      setGraceDays(String(editingDeadline.grace_period_days ?? 0));
      setIsOptionalTerm(Boolean(editingDeadline.is_optional_term));
      setTitle(editingDeadline.title || "");
      setInstructions(editingDeadline.instructions || "");
      setNotifyScholars(false);
    } else {
      setRequirementType(defaultRequirementType);
      setAcademicYear(defaultAcademicYear);
      setSemester(defaultSemester || "1st Semester");
      setSchoolId(ALL_SCHOOLS_VALUE);
      setDueDate("");
      setGraceDays("0");
      setIsOptionalTerm(defaultSemester === "Summer");
      setTitle("");
      setInstructions("");
      setNotifyScholars(true);
    }
    setError("");

    return () => {
      active = false;
    };
  }, [open, editingDeadline, defaultRequirementType, defaultAcademicYear, defaultSemester]);

  const ayOptions = useMemo(() => {
    const set = new Set<string>();
    const seed = [
      ...(academicYearOptions || []),
      ...validAys,
      activeAy,
      defaultAcademicYear,
      editingDeadline?.academic_year,
    ];
    for (const ay of seed) {
      if (ay && /^\d{4}-\d{4}$/.test(ay.trim())) {
        set.add(ay.trim());
      }
    }

    const anchorSource = activeAy || validAys[0] || `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`;
    const startYear = Number.parseInt(anchorSource.split("-")[0], 10);
    if (Number.isFinite(startYear)) {
      for (let offset = 1; offset >= -3; offset--) {
        const y = startYear + offset;
        set.add(`${y}-${y + 1}`);
      }
    }

    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [academicYearOptions, validAys, activeAy, defaultAcademicYear, editingDeadline?.academic_year]);

  const handleSemesterChange = (val: string) => {
    setSemester(val);
    if (!isEditing) {
      setIsOptionalTerm(val === "Summer");
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (saving) return;

    if (!academicYear.trim() || !semester.trim()) {
      setError("Academic Year and Semester are required.");
      return;
    }
    if (!dueDate) {
      setError("Please select a due date.");
      return;
    }

    const parsedGrace = Math.max(0, Math.min(60, Number.parseInt(graceDays || "0", 10) || 0));
    const resolvedSchoolId = schoolId === ALL_SCHOOLS_VALUE ? null : Number(schoolId);

    setSaving(true);
    setError("");
    try {
      if (editingDeadline) {
        await updateDeadline(editingDeadline.deadline_id, {
          due_date: dueDate,
          school_id: resolvedSchoolId,
          grace_period_days: parsedGrace,
          is_optional_term: isOptionalTerm,
          title: title.trim() || undefined,
          instructions: instructions.trim() || undefined,
        });
        toast.success("Submission deadline updated.");
      } else {
        await createDeadline({
          requirement_type: requirementType,
          academic_year: academicYear.trim(),
          semester,
          due_date: dueDate,
          school_id: resolvedSchoolId,
          grace_period_days: parsedGrace,
          is_optional_term: isOptionalTerm,
          title: title.trim() || undefined,
          instructions: instructions.trim() || undefined,
          notify_scholars: notifyScholars,
        });
        toast.success("Submission deadline created.");
      }
      onOpenChange(false);
      onSaved();
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Failed to save deadline.";
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <DialogContent className="sm:max-w-lg rounded-2xl border-line bg-white">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-tint text-navy">
              <CalendarClock className="size-4.5" />
            </span>
            <div>
              <DialogTitle className="text-base font-bold text-navy">
                {isEditing ? "Edit Submission Deadline" : "Set Submission Deadline"}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Scholars past the deadline are flagged overdue for follow-up, while still allowed to submit late.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-navy">Requirement</Label>
              <Select
                value={requirementType}
                onValueChange={(v) => setRequirementType(v as DeadlineRequirementType)}
                disabled={isEditing}
              >
                <SelectTrigger className="h-10 text-xs bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ENROLLMENT">Enrollment (COR &amp; SOA)</SelectItem>
                  <SelectItem value="GRADES">Term Grades (CCG)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-navy">Scope (School)</Label>
              <Select value={schoolId} onValueChange={setSchoolId}>
                <SelectTrigger className="h-10 text-xs bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_SCHOOLS_VALUE}>All Schools (Default)</SelectItem>
                  {schools.map((s) => (
                    <SelectItem key={s.school_id} value={String(s.school_id)}>
                      {s.school_code ? `${s.school_name} (${s.school_code})` : s.school_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <Label htmlFor="deadline-ay" className="text-xs font-semibold text-navy">
                Academic Year
              </Label>
              {ayOptions.length > 0 && !isEditing ? (
                <Select value={academicYear} onValueChange={setAcademicYear}>
                  <SelectTrigger id="deadline-ay" className="h-10 text-xs bg-white">
                    <SelectValue placeholder="Select AY" />
                  </SelectTrigger>
                  <SelectContent>
                    {ayOptions.map((ay) => (
                      <SelectItem key={ay} value={ay}>
                        A.Y. {ay}
                        {ay === activeAy ? " (Active)" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input
                  id="deadline-ay"
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  disabled={isEditing}
                  placeholder="e.g. 2026-2027"
                  className="h-10 text-xs"
                />
              )}
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-navy">Semester / Term</Label>
              <Select value={semester} onValueChange={handleSemesterChange} disabled={isEditing}>
                <SelectTrigger className="h-10 text-xs bg-white">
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
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <Label htmlFor="deadline-due-date" className="text-xs font-semibold text-navy">
                Due Date
              </Label>
              <Input
                id="deadline-due-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                required
                className="h-10 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="deadline-grace" className="text-xs font-semibold text-navy">
                Grace Period (Days)
              </Label>
              <Input
                id="deadline-grace"
                type="number"
                min={0}
                max={60}
                value={graceDays}
                onChange={(e) => setGraceDays(e.target.value)}
                className="h-10 text-xs"
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-line bg-[#FAF9F7] p-3 gap-3">
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-navy">Optional Term Enrollment (Summer / Inter-term)</p>
              <p className="text-[11px] text-muted-foreground leading-snug">
                Only flag scholars who have Summer subjects in their prospectus or already started an enrollment draft.
              </p>
            </div>
            <Switch checked={isOptionalTerm} onCheckedChange={setIsOptionalTerm} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="deadline-instructions" className="text-xs font-semibold text-navy">
              Instructions / Notes for Scholars (Optional)
            </Label>
            <Textarea
              id="deadline-instructions"
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="e.g. If your school registrar has not released your COR/CCG yet, please message the coordinator."
              className="min-h-[70px] text-xs resize-none"
            />
          </div>

          {!isEditing && (
            <label
              htmlFor="deadline-notify-scholars"
              className="flex items-center gap-2 text-xs text-navy cursor-pointer select-none"
            >
              <Checkbox
                id="deadline-notify-scholars"
                checked={notifyScholars}
                onCheckedChange={(checked) => setNotifyScholars(checked === true)}
              />
              <span>Send in-app reminder notification to active scholars now</span>
            </label>
          )}

          {error && <div className="rounded-lg bg-bad-bg px-3 py-2 text-xs font-medium text-bad">{error}</div>}

          <DialogFooter className="gap-2 pt-2">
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
              ) : isEditing ? (
                "Save Changes"
              ) : (
                "Create Deadline"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
