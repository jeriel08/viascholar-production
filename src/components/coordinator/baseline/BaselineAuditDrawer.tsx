/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FileSearch,
  FileText,
  GraduationCap,
  Loader2,
  Lock,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Unlock,
  X,
} from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  coordinatorUpdateSubjects,
  freezeBaseline,
  getCoordinatorBaselineReview,
  type ProspectusSubject,
  requestProspectusReupload,
  type ScholarProspectus,
  type SchoolGradingSystem,
  type TorCrossCheckSummary,
  type UpdateProspectusSubjectInput,
  unfreezeBaseline,
  verifySchoolGrading,
} from "@/lib/api/baseline";
import { formatYearLevelLabel } from "@/lib/validation";

interface YearLevelInference {
  suggestedYearLevel: number;
  maxYearLevel: number;
  completedYears: number[];
  completionPct: number;
}

function inferSuggestedYearLevel(subjects: UpdateProspectusSubjectInput[]): YearLevelInference | null {
  if (subjects.length === 0) return null;

  const yearStats = new Map<number, { total: number; completed: number }>();
  let totalCompletedCount = 0;
  let totalUnitsSum = 0;
  let completedUnitsSum = 0;

  for (const sub of subjects) {
    const units = Number(sub.units) || 0;
    const isCompleted = sub.status === "CREDITED" || sub.status === "PASSED";
    totalUnitsSum += units;
    if (isCompleted) {
      totalCompletedCount += 1;
      completedUnitsSum += units;
    }

    const yl = Number(sub.year_level);
    if (!Number.isInteger(yl) || yl < 1 || yl > 6) continue;

    const current = yearStats.get(yl) ?? { total: 0, completed: 0 };
    current.total += 1;
    if (isCompleted) current.completed += 1;
    yearStats.set(yl, current);
  }

  if (totalCompletedCount === 0 || yearStats.size === 0) return null;

  const yearLevels = Array.from(yearStats.keys()).sort((a, b) => a - b);
  const maxYearLevel = Math.max(...yearLevels);
  const completedYears = yearLevels.filter((yl) => {
    const stat = yearStats.get(yl);
    return stat && stat.total > 0 && stat.completed / stat.total >= 0.8;
  });

  const highestCompletedYear = completedYears.length > 0 ? Math.max(...completedYears) : 0;
  const suggestedYearLevel =
    highestCompletedYear > 0 ? Math.min(highestCompletedYear + 1, maxYearLevel) : yearLevels[0];
  const completionPct = totalUnitsSum > 0 ? Math.round((completedUnitsSum / totalUnitsSum) * 100) : 0;

  return {
    suggestedYearLevel,
    maxYearLevel,
    completedYears,
    completionPct,
  };
}

interface BaselineAuditDrawerProps {
  scholarProfileId: number | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

interface ReviewDocument {
  document_id: number;
  document_type: string;
  label?: string | null;
  file_name?: string | null;
  file_url: string;
  file_type?: string | null;
  file_size?: string | null;
  uploaded_at: string;
}

interface BaselineReviewResponse {
  scholar_profile: {
    profile_id: number;
    student_name: string;
    student_number?: string | null;
    course_of_study?: string | null;
    school_name?: string | null;
    current_year_level?: number | null;
    email: string;
    academic_baseline_status: string;
  };
  school_grading_system?: SchoolGradingSystem | null;
  prospectus?: ScholarProspectus | null;
  documents?: ReviewDocument[];
  awaiting_new_prospectus_upload?: boolean;
  tor_cross_check?: TorCrossCheckSummary | null;
  metrics: {
    total_subjects: number;
    total_units: number;
    credited_units: number;
    remaining_units: number;
    is_frozen: boolean;
  };
}

export function BaselineAuditDrawer({ scholarProfileId, open, onOpenChange, onSuccess }: BaselineAuditDrawerProps) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [data, setData] = useState<BaselineReviewResponse | null>(null);
  const [subjectsList, setSubjectsList] = useState<UpdateProspectusSubjectInput[]>([]);
  const [selectedDocIndex, setSelectedDocIndex] = useState(0);
  const [freezeConfirmOpen, setFreezeConfirmOpen] = useState(false);
  const [updateYearLevelOnFreeze, setUpdateYearLevelOnFreeze] = useState(false);
  const [selectedYearLevelOnFreeze, setSelectedYearLevelOnFreeze] = useState<number>(1);
  const [reuploadOpen, setReuploadOpen] = useState(false);
  const [reuploadReason, setReuploadReason] = useState("");

  const fetchReview = useCallback(async (id: number) => {
    try {
      setLoading(true);
      setSelectedDocIndex(0);
      const res = (await getCoordinatorBaselineReview(id, true)) as BaselineReviewResponse;
      setData(res);
      if (res.prospectus?.subjects) {
        setSubjectsList(
          res.prospectus.subjects.map((s: ProspectusSubject) => ({
            subject_id: s.subject_id,
            subject_code: s.subject_code,
            descriptive_title: s.descriptive_title,
            units: Number(s.units) || 3.0,
            year_level: s.year_level || 1,
            semester: s.semester || "1st Semester",
            status: s.status || "UNTAKEN",
            grade: s.grade != null ? Number(s.grade) : undefined,
          })),
        );
      } else {
        setSubjectsList([]);
      }
    } catch (err) {
      console.error("Failed to fetch baseline review:", err);
      toast.error(err instanceof Error ? err.message : "Failed to load baseline review.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open && scholarProfileId) {
      fetchReview(scholarProfileId);
    }
  }, [open, scholarProfileId, fetchReview]);

  const handleFieldChange = (
    index: number,
    field: keyof UpdateProspectusSubjectInput,
    value: string | number | string[] | undefined,
  ) => {
    const updated = [...subjectsList];
    updated[index] = { ...updated[index], [field]: value };
    setSubjectsList(updated);
  };

  const handleAddSubject = () => {
    setSubjectsList([
      ...subjectsList,
      {
        subject_code: "SUBJ 101",
        descriptive_title: "Subject Title",
        units: 3.0,
        year_level: 1,
        semester: "1st Semester",
        status: "UNTAKEN",
      },
    ]);
  };

  const handleRemoveSubject = (idx: number) => {
    setSubjectsList(subjectsList.filter((_, i) => i !== idx));
  };

  const handleSaveSubjects = async () => {
    if (!data?.prospectus?.prospectus_id) return;
    try {
      setSaving(true);
      await coordinatorUpdateSubjects(data.prospectus.prospectus_id, {
        subjects: subjectsList,
      });
      toast.success("Prospectus subjects updated.");
      if (scholarProfileId) fetchReview(scholarProfileId);
      onSuccess();
    } catch (err) {
      console.error("Failed to save subjects:", err);
      toast.error(err instanceof Error ? err.message : "Failed to save prospectus edits.");
    } finally {
      setSaving(false);
    }
  };

  const yearInference = useMemo(() => inferSuggestedYearLevel(subjectsList), [subjectsList]);

  const executeFreeze = async (updatedYearLevel?: number) => {
    if (!data?.prospectus?.prospectus_id) return;
    try {
      setActionLoading(true);
      await freezeBaseline(data.prospectus.prospectus_id, undefined, updatedYearLevel);
      toast.success(
        updatedYearLevel
          ? `Academic baseline frozen and year level updated to ${formatYearLevelLabel(updatedYearLevel)}.`
          : "Academic baseline frozen and approved.",
      );
      setFreezeConfirmOpen(false);
      if (scholarProfileId) fetchReview(scholarProfileId);
      onSuccess();
    } catch (err) {
      console.error("Failed to freeze baseline:", err);
      toast.error(err instanceof Error ? err.message : "Failed to freeze baseline.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleRequestReuploadSubmit = async () => {
    if (!data?.prospectus?.prospectus_id) return;
    const trimmed = reuploadReason.trim();
    if (!trimmed) {
      toast.error("Please provide a reason for requesting a re-upload.");
      return;
    }

    try {
      setActionLoading(true);
      await requestProspectusReupload(data.prospectus.prospectus_id, trimmed);
      toast.success("Prospectus re-upload requested and scholar notified.");
      setReuploadOpen(false);
      setReuploadReason("");
      if (scholarProfileId) fetchReview(scholarProfileId);
      onSuccess();
    } catch (err) {
      console.error("Failed to request prospectus re-upload:", err);
      toast.error(err instanceof Error ? err.message : "Failed to request prospectus re-upload.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleUnfreeze = async () => {
    if (!data?.prospectus?.prospectus_id) return;
    try {
      setActionLoading(true);
      await unfreezeBaseline(data.prospectus.prospectus_id);
      toast.success("Academic baseline unlocked for edits.");
      if (scholarProfileId) fetchReview(scholarProfileId);
      onSuccess();
    } catch (err) {
      console.error("Failed to unfreeze baseline:", err);
      toast.error(err instanceof Error ? err.message : "Failed to unfreeze baseline.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleVerifySchool = async (schoolId: number) => {
    try {
      await verifySchoolGrading(schoolId);
      if (scholarProfileId) fetchReview(scholarProfileId);
      onSuccess();
    } catch (err) {
      console.error("Failed to verify school grading:", err);
    }
  };

  if (!open || !scholarProfileId) return null;

  const docs = data?.documents || [];
  const currentDoc = docs[selectedDocIndex] || null;
  const isFrozen = data?.prospectus?.is_frozen || false;
  const school = data?.school_grading_system as SchoolGradingSystem | null;
  const scholar = data?.scholar_profile;
  const isAwaitingShiftProspectus = Boolean(
    data?.awaiting_new_prospectus_upload ||
      (scholar?.academic_baseline_status === "PENDING_SHIFT_PROSPECTUS" && !data?.prospectus),
  );
  const rawFileUrl = currentDoc?.file_url;
  const isFileUrlValid = Boolean(
    rawFileUrl &&
      (rawFileUrl.startsWith("http://") ||
        rawFileUrl.startsWith("https://") ||
        rawFileUrl.startsWith("blob:") ||
        rawFileUrl.startsWith("data:"))
  );
  const fileUrl = isFileUrlValid ? rawFileUrl : null;

  const totalUnits = subjectsList.reduce((acc, s) => acc + (Number(s.units) || 0), 0);
  const creditedSubjectsCount = subjectsList.filter((s) => s.status === "CREDITED" || s.status === "PASSED").length;
  const creditedUnits = subjectsList
    .filter((s) => s.status === "CREDITED" || s.status === "PASSED")
    .reduce((acc, s) => acc + (Number(s.units) || 0), 0);
  const remainingUnits = subjectsList
    .filter((s) => s.status !== "CREDITED" && s.status !== "PASSED")
    .reduce((acc, s) => acc + (Number(s.units) || 0), 0);

  const currentYearLevel = scholar?.current_year_level ?? null;
  const hasYearLevelMismatch = Boolean(
    !isFrozen &&
      !isAwaitingShiftProspectus &&
      currentYearLevel &&
      yearInference &&
      yearInference.suggestedYearLevel !== currentYearLevel,
  );
  const isSevereYearDiscrepancy = Boolean(
    hasYearLevelMismatch &&
      currentYearLevel &&
      yearInference &&
      (currentYearLevel === 1 || Math.abs(yearInference.suggestedYearLevel - currentYearLevel) >= 2),
  );

  const torCrossCheck = data?.tor_cross_check ?? null;
  const isYear2Plus = (currentYearLevel ?? 1) >= 2;
  const hasBlankVsTorDiscrepancy = Boolean(
    !isFrozen &&
      !isAwaitingShiftProspectus &&
      isYear2Plus &&
      torCrossCheck &&
      torCrossCheck.tor_course_count > 0 &&
      creditedSubjectsCount === 0,
  );
  const hasLargeTorCountGap = Boolean(
    !isFrozen &&
      !isAwaitingShiftProspectus &&
      isYear2Plus &&
      torCrossCheck &&
      torCrossCheck.tor_course_count > 0 &&
      !hasBlankVsTorDiscrepancy &&
      Math.abs(creditedSubjectsCount - torCrossCheck.tor_course_count) >= 5,
  );
  const needsReupload = data?.prospectus?.document?.status === "NEEDS_REUPLOAD";
  const shouldWarnOnFreeze = hasYearLevelMismatch || hasBlankVsTorDiscrepancy;
  const targetYearLevelToApply =
    updateYearLevelOnFreeze && selectedYearLevelOnFreeze !== currentYearLevel ? selectedYearLevelOnFreeze : undefined;

  const openReuploadDialog = () => {
    if (isSevereYearDiscrepancy && currentYearLevel && yearInference) {
      setReuploadReason(
        `Profile is admitted as ${formatYearLevelLabel(currentYearLevel)}, but the uploaded prospectus shows ${creditedUnits.toFixed(1)} / ${totalUnits.toFixed(1)} units (${yearInference.completionPct}%) credited (${formatYearLevelLabel(yearInference.suggestedYearLevel)} standing). Please upload your correct curriculum prospectus.`,
      );
    } else if (hasBlankVsTorDiscrepancy && torCrossCheck) {
      setReuploadReason(
        `Application TOR (${torCrossCheck.file_name || "TOR"}) contains ${torCrossCheck.tor_course_count} graded subjects, but the uploaded prospectus lists 0 credited courses. Please upload your official evaluated prospectus with credited grades included.`,
      );
    } else {
      setReuploadReason("");
    }
    setReuploadOpen(true);
  };

  const handleFreezeClick = () => {
    if (!data?.prospectus?.prospectus_id) return;
    if (shouldWarnOnFreeze) {
      setUpdateYearLevelOnFreeze(false);
      setSelectedYearLevelOnFreeze(yearInference?.suggestedYearLevel ?? currentYearLevel ?? 1);
      setFreezeConfirmOpen(true);
      return;
    }
    void executeFreeze();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex justify-end transition-opacity">
      <div className="w-full max-w-6xl bg-slate-50 h-full flex flex-col shadow-2xl overflow-hidden border-l border-slate-200">
        {/* Drawer Header */}
        <div className="bg-white px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div>
            <div className="flex items-center gap-2.5">
              <BookOpen className="size-5 text-[#0a4f42]" />
              <h2 className="text-lg font-bold text-slate-900">Academic Baseline Audit & Verification</h2>
              {scholar && (
                <Badge
                  variant="outline"
                  className="bg-[#0a4f42]/10 text-[#0a4f42] border-[#0a4f42]/30 text-xs font-bold"
                >
                  {scholar.student_name} {scholar.student_number ? `(${scholar.student_number})` : ""}
                </Badge>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {currentYearLevel ? `${formatYearLevelLabel(currentYearLevel)} • ` : ""}
              {scholar?.course_of_study ? `${scholar.course_of_study} • ` : ""}
              {scholar?.school_name || "Institution"} • Verify curriculum prospectus against original document and
              freeze baseline.
            </p>
          </div>

          <div className="flex items-center gap-3">
            {isFrozen ? (
              <div className="flex flex-col items-end">
                <Badge className="bg-emerald-600/15 text-emerald-700 border-emerald-600/30 gap-1 text-xs py-1">
                  <Lock className="w-3.5 h-3.5" /> Baseline Locked
                </Badge>
                {data?.prospectus?.frozen_by_employee && (
                  <span className="text-[11px] text-slate-500 mt-0.5">
                    by {data.prospectus.frozen_by_employee.first_name} {data.prospectus.frozen_by_employee.last_name}
                    {data.prospectus.frozen_by_employee.user?.role
                      ? ` (${data.prospectus.frozen_by_employee.user.role.charAt(0) + data.prospectus.frozen_by_employee.user.role.slice(1).toLowerCase()})`
                      : ""}
                  </span>
                )}
              </div>
            ) : isAwaitingShiftProspectus ? (
              <Badge className="bg-indigo-50 text-indigo-800 border-indigo-200 text-xs py-1">
                Shift: Awaiting New Prospectus
              </Badge>
            ) : (
              <Badge className="bg-amber-500/15 text-amber-700 border-amber-500/30 text-xs py-1">
                Awaiting Coordinator Approval
              </Badge>
            )}

            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            >
              <X className="size-5" />
            </button>
          </div>
        </div>

        {loading || !data ? (
          <div className="flex-1 flex items-center justify-center py-24 text-xs text-slate-500">
            {loading
              ? "Loading scholar curriculum documents and parsed subjects..."
              : "No baseline submission found for this scholar."}
          </div>
        ) : (
          <div className="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-12 gap-0">
            {/* Left: Document Preview */}
            <div className="lg:col-span-6 bg-slate-900 border-r border-slate-800 flex flex-col h-full overflow-hidden">
              <div className="bg-slate-800/80 px-4 py-2 flex items-center justify-between border-b border-slate-700 shrink-0">
                <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <FileText className="size-3.5" />
                  Uploaded Documents ({docs.length})
                </span>
                {currentDoc && (
                  <a
                    href={currentDoc.file_url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-teal-400 hover:text-teal-300 flex items-center gap-1 font-medium"
                  >
                    <span>Open External</span>
                    <ExternalLink className="size-3.5" />
                  </a>
                )}
              </div>

              {docs.length > 1 && (
                <div className="flex gap-1.5 px-3 pt-2 pb-1 overflow-x-auto bg-slate-900 shrink-0">
                  {docs.map((d, idx) => (
                    <Button
                      key={d.document_id || `doc-tab-${idx}`}
                      variant={selectedDocIndex === idx ? "default" : "outline"}
                      size="sm"
                      onClick={() => setSelectedDocIndex(idx)}
                      className={`text-[11px] h-7 px-2.5 whitespace-nowrap ${
                        selectedDocIndex === idx
                          ? "bg-[#0a4f42] hover:bg-[#083c32] text-white border-transparent"
                          : "bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700"
                      }`}
                    >
                      {d.label || d.document_type}
                    </Button>
                  ))}
                </div>
              )}

              <div className="flex-1 p-2 bg-slate-950 flex items-center justify-center overflow-auto relative">
                {currentDoc && fileUrl ? (
                  currentDoc.file_type?.includes("pdf") || fileUrl.endsWith(".pdf") ? (
                    <iframe
                      src={`${fileUrl}#toolbar=0`}
                      className="w-full h-full rounded-md border-0"
                      title="Uploaded Document Preview"
                    />
                  ) : (
                    <Image
                      src={fileUrl}
                      alt="Document preview"
                      fill
                      unoptimized
                      className="object-contain rounded-md"
                    />
                  )
                ) : (
                  <p className="text-xs text-slate-500">
                    {currentDoc ? "Document preview unavailable (file URL not found or inaccessible)." : "No document file uploaded."}
                  </p>
                )}
              </div>
            </div>

            {/* Right: Verification Panel */}
            <div className="lg:col-span-6 flex flex-col h-full overflow-hidden p-5 space-y-4 bg-white">
              {/* School Scale Banner */}
              {school && (
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs flex items-center justify-between shrink-0">
                  <span className="text-slate-500">
                    Scale:{" "}
                    <strong className="text-slate-900">
                      {Number(school.highest_grade)} max / {Number(school.passing_grade)} pass
                    </strong>
                  </span>
                  {!school.is_verified && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleVerifySchool(school.school_id)}
                      className="text-[11px] h-6 px-2 text-emerald-600 hover:text-emerald-700"
                    >
                      Verify Scale
                    </Button>
                  )}
                </div>
              )}

              {/* Metric Strip */}
              <div className="grid grid-cols-4 gap-2.5 shrink-0">
                <div className="bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-center">
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">Total Subjects</span>
                  <span className="text-base font-black text-slate-900">{subjectsList.length}</span>
                </div>
                <div className="bg-teal-50/70 border border-teal-100 p-2.5 rounded-xl text-center">
                  <span className="text-[10px] uppercase font-bold text-teal-700 block">Total Units</span>
                  <span className="text-base font-black text-[#0a4f42]">{totalUnits.toFixed(1)}</span>
                </div>
                <div className="bg-emerald-50/70 border border-emerald-100 p-2.5 rounded-xl text-center">
                  <span className="text-[10px] uppercase font-bold text-emerald-700 block">Credited Units</span>
                  <span className="text-base font-black text-emerald-900">{creditedUnits.toFixed(1)}</span>
                </div>
                <div className="bg-amber-50/70 border border-amber-100 p-2.5 rounded-xl text-center">
                  <span className="text-[10px] uppercase font-bold text-amber-700 block">Remaining Units</span>
                  <span className="text-base font-black text-amber-900">{remainingUnits.toFixed(1)}</span>
                </div>
              </div>

              {/* Audit Lock Banner */}
              {isFrozen ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-3 flex items-start gap-2.5 shrink-0">
                  <CheckCircle2 className="size-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div className="space-y-0.5 text-xs text-emerald-900">
                    <span className="font-bold block">Academic Baseline Frozen & Audited</span>
                    <p className="text-[11px] text-emerald-700 leading-snug">
                      Approved by{" "}
                      <strong>
                        {data.prospectus?.frozen_by_employee
                          ? `${data.prospectus.frozen_by_employee.first_name} ${data.prospectus.frozen_by_employee.last_name}`
                          : "Authorized Staff"}
                      </strong>
                      {data.prospectus?.frozen_by_employee?.user?.role && (
                        <span>
                          {" "}
                          (
                          {data.prospectus.frozen_by_employee.user.role.charAt(0) +
                            data.prospectus.frozen_by_employee.user.role.slice(1).toLowerCase()}
                          )
                        </span>
                      )}
                      {data.prospectus?.frozen_by_employee?.title && (
                        <span> • {data.prospectus.frozen_by_employee.title}</span>
                      )}
                      {data.prospectus?.frozen_at && (
                        <span>
                          {" "}
                          on{" "}
                          {new Date(data.prospectus.frozen_at).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </span>
                      )}
                    </p>
                  </div>
                </div>
              ) : isAwaitingShiftProspectus ? (
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/80 p-3.5 flex items-start gap-2.5 shrink-0">
                  <AlertTriangle className="size-4 text-indigo-700 shrink-0 mt-0.5" />
                  <div className="space-y-1 text-xs text-indigo-950">
                    <span className="font-bold block">Shift / Transfer Approved: Awaiting New Prospectus</span>
                    <p className="text-[11px] text-indigo-800 leading-relaxed">
                      This scholar has not uploaded their new program prospectus yet. The previous program&apos;s
                      prospectus is hidden from this audit view and cannot be edited or frozen until the new
                      prospectus is uploaded.
                    </p>
                  </div>
                </div>
              ) : needsReupload ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50/90 p-3 flex items-start gap-2.5 shrink-0 text-xs text-rose-950">
                  <RotateCcw className="size-4 text-rose-700 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <span className="font-bold block">Re-upload Requested from Scholar</span>
                    {data?.prospectus?.document?.rejection_reason && (
                      <p className="text-[11px] text-rose-800 leading-relaxed">
                        Reason: {data.prospectus.document.rejection_reason}
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-2.5 flex items-center gap-2 shrink-0">
                  <AlertTriangle className="size-4 text-amber-600 shrink-0" />
                  <span className="text-xs font-semibold text-amber-900">
                    Prospectus pending review. Verify subjects before freezing.
                  </span>
                </div>
              )}

              {!isFrozen &&
                !isAwaitingShiftProspectus &&
                subjectsList.length > 0 &&
                creditedUnits === 0 &&
                !hasBlankVsTorDiscrepancy && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-2.5 flex items-start gap-2 shrink-0 text-[11px] text-amber-950">
                    <AlertTriangle className="size-3.5 text-amber-700 shrink-0 mt-0.5" />
                    <span>
                      <strong>Zero Credited Subjects Detected:</strong> Double-check the uploaded document on the left to
                      verify whether credited courses/grades were missed before freezing.
                    </span>
                  </div>
                )}

              {hasYearLevelMismatch && yearInference && currentYearLevel && (
                <div
                  className={`rounded-xl border p-2.5 flex items-start gap-2 shrink-0 text-[11px] ${
                    isSevereYearDiscrepancy
                      ? "border-rose-300 bg-rose-50 text-rose-950"
                      : "border-amber-300 bg-amber-50/95 text-amber-950"
                  }`}
                >
                  <GraduationCap
                    className={`size-4 shrink-0 mt-0.5 ${isSevereYearDiscrepancy ? "text-rose-700" : "text-amber-700"}`}
                  />
                  <span>
                    <strong>
                      {isSevereYearDiscrepancy
                        ? "Possible Wrong Document (Year Level Discrepancy):"
                        : "Year Level Mismatch Detected:"}
                    </strong>{" "}
                    Scholar was admitted as <strong>{formatYearLevelLabel(currentYearLevel)}</strong>
                    {currentYearLevel === 1 ? " (Form 138 / Form 9)" : ""}, but this prospectus shows{" "}
                    <strong>
                      {creditedUnits.toFixed(1)} / {totalUnits.toFixed(1)} units ({yearInference.completionPct}%)
                    </strong>{" "}
                    credited ({formatYearLevelLabel(yearInference.suggestedYearLevel)} standing). Verify the student
                    name on the document or click <strong>Request Re-upload</strong>; you can choose whether to keep
                    their admitted <strong>{formatYearLevelLabel(currentYearLevel)}</strong> level or update it when
                    freezing.
                  </span>
                </div>
              )}

              {(hasBlankVsTorDiscrepancy || hasLargeTorCountGap) && torCrossCheck && (
                <div
                  className={`rounded-xl border p-2.5 flex items-start gap-2 shrink-0 text-[11px] ${
                    hasBlankVsTorDiscrepancy
                      ? "border-rose-300 bg-rose-50 text-rose-950"
                      : "border-sky-300 bg-sky-50/90 text-sky-950"
                  }`}
                >
                  <FileSearch
                    className={`size-4 shrink-0 mt-0.5 ${hasBlankVsTorDiscrepancy ? "text-rose-700" : "text-sky-700"}`}
                  />
                  <span>
                    <strong>Application TOR Cross-Check (Read-Only):</strong>{" "}
                    {hasBlankVsTorDiscrepancy
                      ? `Scholar's application TOR (${torCrossCheck.file_name || "TOR"}) has ${torCrossCheck.tor_course_count} graded courses, but this prospectus shows 0 credited subjects. Verify they uploaded their registrar-evaluated prospectus rather than a blank catalog, or request a re-upload.`
                      : `Prospectus lists ${creditedSubjectsCount} credited subjects vs. ${torCrossCheck.tor_course_count} graded subjects on their application TOR (${creditedSubjectsCount >= torCrossCheck.tor_course_count ? "+" : ""}${creditedSubjectsCount - torCrossCheck.tor_course_count}). Only the registrar-issued evaluated prospectus determines official crediting. Inspect both documents on the left before freezing.`}
                  </span>
                </div>
              )}

              {!isAwaitingShiftProspectus ? (
                <>
                  {/* Subject Table Column Headers */}
                  <div className="grid grid-cols-12 gap-2 px-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider shrink-0">
                    <div className="col-span-3">Code</div>
                    <div className="col-span-4">Descriptive Title</div>
                    <div className="col-span-2">Status</div>
                    <div className="col-span-2">Grade</div>
                    {!isFrozen && <div className="col-span-1 text-right">Action</div>}
                  </div>

                  {/* Editable Subjects Table */}
                  <div className="flex-1 overflow-y-auto pr-1 space-y-2">
                    {subjectsList.map((sub, idx) => (
                      <div
                        key={sub.subject_id ? `subj-id-${sub.subject_id}` : `subj-idx-${sub.subject_code}-${idx}`}
                        className="p-2.5 bg-white rounded-xl border border-slate-200 grid grid-cols-12 gap-2 items-center text-xs shadow-xs"
                      >
                        <div className="col-span-3">
                          <Input
                            value={sub.subject_code}
                            onChange={(e) => handleFieldChange(idx, "subject_code", e.target.value)}
                            className="h-8 text-xs font-mono py-1"
                            disabled={isFrozen}
                          />
                        </div>
                        <div className="col-span-4">
                          <Input
                            value={sub.descriptive_title}
                            onChange={(e) => handleFieldChange(idx, "descriptive_title", e.target.value)}
                            className="h-8 text-xs py-1"
                            disabled={isFrozen}
                          />
                        </div>
                        <div className="col-span-2">
                          <Select
                            value={sub.status || "UNTAKEN"}
                            onValueChange={(val) => handleFieldChange(idx, "status", val)}
                            disabled={isFrozen}
                          >
                            <SelectTrigger size="sm" className="h-8 text-xs py-1">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="UNTAKEN">Untaken</SelectItem>
                              <SelectItem value="CREDITED">Credited</SelectItem>
                              <SelectItem value="ENROLLED">Enrolled</SelectItem>
                              <SelectItem value="PASSED">Passed</SelectItem>
                              <SelectItem value="FAILED">Failed</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="col-span-2">
                          <Input
                            type="number"
                            step="0.1"
                            placeholder="Grade"
                            value={sub.grade ?? ""}
                            onChange={(e) =>
                              handleFieldChange(idx, "grade", e.target.value ? parseFloat(e.target.value) : undefined)
                            }
                            className="h-8 text-xs font-mono py-1"
                            disabled={isFrozen}
                          />
                        </div>
                        {!isFrozen && (
                          <div className="col-span-1 flex justify-end">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleRemoveSubject(idx)}
                              className="h-8 w-8 text-slate-400 hover:text-rose-600"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        )}
                      </div>
                    ))}

                    {!isFrozen && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleAddSubject}
                        className="w-full gap-1 text-xs h-8 border-dashed"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Subject
                      </Button>
                    )}
                  </div>
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-xs text-slate-500">
                  <BookOpen className="size-8 text-slate-400 mb-2" />
                  <p className="font-semibold text-slate-700">Waiting for scholar to upload new prospectus</p>
                  <p className="mt-1 max-w-sm">
                    Once the scholar uploads and submits their new program prospectus, the extracted subjects and
                    document preview will appear here for verification.
                  </p>
                </div>
              )}

              {/* Action Buttons */}
              <div className="pt-3 border-t border-slate-200 mt-auto flex flex-wrap items-center justify-end gap-2 shrink-0">
                {isAwaitingShiftProspectus ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onOpenChange(false)}
                    className="h-9.5 rounded-xl text-xs font-semibold px-4 whitespace-nowrap"
                  >
                    Close
                  </Button>
                ) : !isFrozen ? (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={openReuploadDialog}
                      disabled={actionLoading || saving || !data?.prospectus}
                      className="sm:mr-auto h-9.5 rounded-xl gap-1.5 text-xs font-semibold px-3 whitespace-nowrap border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Request Re-upload
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleSaveSubjects}
                      disabled={saving || !data?.prospectus}
                      className="h-9.5 rounded-xl gap-1.5 text-xs font-semibold px-3.5 whitespace-nowrap"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {saving ? "Saving..." : "Save Edits"}
                    </Button>
                    <Button
                      size="sm"
                      onClick={handleFreezeClick}
                      disabled={actionLoading || !data?.prospectus}
                      className="h-9.5 rounded-xl gap-1.5 text-xs font-bold px-4 whitespace-nowrap bg-[#0a4f42] hover:bg-[#083c32] text-white shadow-xs"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      {actionLoading ? "Freezing..." : "Freeze & Approve Baseline"}
                    </Button>
                  </>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleUnfreeze}
                    disabled={actionLoading}
                    className="h-9.5 rounded-xl gap-1.5 text-xs font-semibold px-3.5 whitespace-nowrap border-amber-300 bg-amber-50/60 hover:bg-amber-100 text-amber-900"
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    {actionLoading ? "Unfreezing..." : "Unlock / Unfreeze Baseline"}
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Discrepancy Confirmation Dialog before Freezing (Never promotes year level) */}
      <AlertDialog
        open={freezeConfirmOpen}
        onOpenChange={(nextOpen) => {
          if (actionLoading) return;
          setFreezeConfirmOpen(nextOpen);
        }}
      >
        <AlertDialogContent className="flex! flex-col! gap-4 w-[92vw]! max-w-2xl! sm:max-w-2xl! max-h-[90svh] overflow-y-auto rounded-2xl border-line bg-white p-5 sm:p-6 shadow-2xl">
          <AlertDialogHeader className="flex! flex-col! items-start! gap-2.5 text-left!">
            <div className="flex items-center gap-3 w-full">
              <span
                className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${
                  isSevereYearDiscrepancy || hasBlankVsTorDiscrepancy
                    ? "bg-rose-100 text-rose-700"
                    : "bg-amber-100 text-amber-700"
                }`}
              >
                <AlertTriangle className="size-5" />
              </span>
              <AlertDialogTitle className="text-base sm:text-lg font-bold text-navy leading-snug">
                Discrepancy Detected: Freeze Baseline Anyway?
              </AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-xs sm:text-sm text-slate-600 leading-relaxed text-left space-y-2">
              {hasYearLevelMismatch && currentYearLevel && yearInference && (
                <span className="block">
                  This scholar was admitted as <strong className="text-navy">{formatYearLevelLabel(currentYearLevel)}</strong>
                  , yet the uploaded prospectus shows{" "}
                  <strong className="text-navy">
                    {creditedUnits.toFixed(1)} / {totalUnits.toFixed(1)} units ({yearInference.completionPct}%)
                  </strong>{" "}
                  credited ({formatYearLevelLabel(yearInference.suggestedYearLevel)} standing).
                </span>
              )}
              {hasBlankVsTorDiscrepancy && torCrossCheck && (
                <span className="block">
                  Their application TOR has <strong className="text-navy">{torCrossCheck.tor_course_count}</strong>{" "}
                  graded courses, but this prospectus currently has <strong className="text-navy">0</strong> credited
                  courses.
                </span>
              )}
              <span className="block">
                Freezing locks the curriculum checklist as-is. If this is the wrong document, request a re-upload
                instead.
              </span>
            </AlertDialogDescription>
          </AlertDialogHeader>

          {hasYearLevelMismatch && currentYearLevel && yearInference && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-2.5 text-xs">
              <label className="flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={updateYearLevelOnFreeze}
                  disabled={actionLoading}
                  onChange={(e) => setUpdateYearLevelOnFreeze(e.target.checked)}
                  className="mt-0.5 size-4 rounded border-slate-300 accent-[#0a4f42] cursor-pointer"
                />
                <div className="space-y-1">
                  <span className="font-semibold text-navy block">
                    Also update scholar&apos;s year level from {formatYearLevelLabel(currentYearLevel)} to{" "}
                    {formatYearLevelLabel(selectedYearLevelOnFreeze)}
                  </span>
                  <span className="text-[11px] text-slate-500 block leading-relaxed">
                    Leave unchecked to keep their admitted {formatYearLevelLabel(currentYearLevel)} standing. Check this
                    only if the uploaded prospectus reflects their verified registrar standing.
                  </span>
                </div>
              </label>

              {updateYearLevelOnFreeze && (
                <div className="flex flex-wrap items-center gap-2 pl-6.5 pt-0.5">
                  <span className="text-[11px] font-semibold text-slate-700">Target Year Level:</span>
                  <Select
                    value={String(selectedYearLevelOnFreeze)}
                    onValueChange={(val) => setSelectedYearLevelOnFreeze(Number(val))}
                    disabled={actionLoading}
                  >
                    <SelectTrigger size="sm" className="h-8 w-44 bg-white text-xs font-medium">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="z-60">
                      {[1, 2, 3, 4, 5].map((yr) => (
                        <SelectItem key={yr} value={String(yr)}>
                          {formatYearLevelLabel(yr)}
                          {yr === yearInference.suggestedYearLevel ? " (Suggested)" : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          )}

          <AlertDialogFooter className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 pt-3 border-t border-slate-100">
            <AlertDialogCancel
              disabled={actionLoading}
              className="m-0 h-9.5 rounded-xl px-3.5 text-xs whitespace-nowrap w-full sm:w-auto"
            >
              Cancel
            </AlertDialogCancel>
            <Button
              type="button"
              variant="outline"
              disabled={actionLoading}
              onClick={() => {
                setFreezeConfirmOpen(false);
                openReuploadDialog();
              }}
              className="h-9.5 rounded-xl px-3.5 gap-1.5 border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800 text-xs font-semibold whitespace-nowrap w-full sm:w-auto"
            >
              <RotateCcw className="size-3.5" />
              Request Re-upload Instead
            </Button>
            <Button
              type="button"
              disabled={actionLoading}
              onClick={() => void executeFreeze(targetYearLevelToApply)}
              className="h-9.5 rounded-xl px-4 gap-1.5 bg-[#0a4f42] hover:bg-[#083c32] text-white text-xs font-bold whitespace-nowrap w-full sm:w-auto"
            >
              {actionLoading ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  Freezing...
                </>
              ) : targetYearLevelToApply ? (
                `Freeze & Update to ${formatYearLevelLabel(targetYearLevelToApply)}`
              ) : (
                `Freeze & Keep ${currentYearLevel ? formatYearLevelLabel(currentYearLevel) : "Year Level"}`
              )}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Request Prospectus Re-upload Dialog */}
      <AlertDialog
        open={reuploadOpen}
        onOpenChange={(nextOpen) => {
          if (actionLoading) return;
          setReuploadOpen(nextOpen);
        }}
      >
        <AlertDialogContent className="flex! flex-col! gap-4 w-[92vw]! max-w-lg! sm:max-w-lg! max-h-[90svh] overflow-y-auto rounded-2xl border-line bg-white p-5 sm:p-6 shadow-2xl">
          <AlertDialogHeader className="flex! flex-col! items-start! gap-2 text-left!">
            <div className="flex items-center gap-3 w-full">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
                <RotateCcw className="size-5" />
              </span>
              <AlertDialogTitle className="text-base sm:text-lg font-bold text-navy leading-snug">
                Request Prospectus Re-upload
              </AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-xs sm:text-sm text-slate-600 leading-relaxed text-left">
              This returns the prospectus to the scholar with your note so they can upload the correct curriculum
              document before their baseline is approved.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="w-full space-y-2 text-xs">
            <label htmlFor="prospectus-reupload-reason" className="block font-semibold text-navy">
              Reason for Re-upload Request
            </label>
            <Textarea
              id="prospectus-reupload-reason"
              rows={4}
              value={reuploadReason}
              onChange={(e) => setReuploadReason(e.target.value)}
              disabled={actionLoading}
              placeholder="Explain why this prospectus was rejected (e.g. wrong year level curriculum, blank template without credited grades, unreadable scan)..."
              className="w-full resize-none bg-white text-xs leading-relaxed"
            />
          </div>

          <AlertDialogFooter className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-slate-100">
            <AlertDialogCancel
              disabled={actionLoading}
              className="m-0 h-9.5 px-3.5 text-xs whitespace-nowrap w-full sm:w-auto"
            >
              Cancel
            </AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              disabled={actionLoading || !reuploadReason.trim()}
              onClick={() => void handleRequestReuploadSubmit()}
              className="h-9.5 px-4 gap-1.5 text-xs font-bold whitespace-nowrap w-full sm:w-auto"
            >
              {actionLoading ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  Sending...
                </>
              ) : (
                <>
                  <RotateCcw className="size-3.5" />
                  Send Re-upload Request
                </>
              )}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
