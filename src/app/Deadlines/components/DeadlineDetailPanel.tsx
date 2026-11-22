"use client";

import {
  Building2,
  CalendarClock,
  CheckCircle2,
  Edit2,
  ExternalLink,
  Eye,
  FileCheck2,
  Info,
  Loader2,
  MessageSquare,
  MoreHorizontal,
  Power,
  Search,
  Send,
  ShieldOff,
  Trash2,
  Undo2,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { EnrollmentAuditDrawer } from "@/components/coordinator/enrollment/EnrollmentAuditDrawer";
import { GradeAuditDrawer } from "@/components/coordinator/grade/GradeAuditDrawer";
import { ContactMissingScholarDialog } from "@/components/deadlines/ContactMissingScholarDialog";
import { DeadlineStatusBadge } from "@/components/deadlines/DeadlineStatusBadge";
import { ExemptScholarDialog } from "@/components/deadlines/ExemptScholarDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ApiError } from "@/lib/api";
import {
  type DeadlineComplianceItem,
  type DeadlineDetailComplianceResponse,
  removeDeadlineExemption,
  type SubmissionDeadline,
} from "@/lib/api/deadlines";
import { BatchEndorseDialog } from "./BatchEndorseDialog";

interface DeadlineDetailPanelProps {
  detail: DeadlineDetailComplianceResponse | null;
  loading: boolean;
  busyAction: boolean;
  chatBasePath: string;
  onEdit: (deadline: SubmissionDeadline) => void;
  onToggleActive: (deadline: SubmissionDeadline) => void;
  onDelete: (deadline: SubmissionDeadline) => Promise<void> | void;
  onSelectDeadline: (deadlineId: number) => void;
  onRefresh: () => void;
}

const CONTACTABLE_STATUSES = new Set([
  "OVERDUE",
  "NEEDS_ACTION",
  "UPCOMING",
  "NOT_SUBMITTED",
]);

export function DeadlineDetailPanel({
  detail,
  loading,
  busyAction,
  chatBasePath,
  onEdit,
  onToggleActive,
  onDelete,
  onSelectDeadline,
  onRefresh,
}: DeadlineDetailPanelProps) {
  const [statusFilter, setStatusFilter] = useState("COVERED_ALL");
  const [schoolFilter, setSchoolFilter] = useState("ALL");
  const [scholarSearch, setScholarSearch] = useState("");
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());

  const [contactOpen, setContactOpen] = useState(false);
  const [contactTargets, setContactTargets] = useState<
    DeadlineComplianceItem[]
  >([]);
  const [exemptItem, setExemptItem] = useState<DeadlineComplianceItem | null>(
    null,
  );
  const [removingExemptKey, setRemovingExemptKey] = useState<string | null>(
    null,
  );
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [auditEnrollmentId, setAuditEnrollmentId] = useState<number | null>(
    null,
  );
  const [auditGradeDocId, setAuditGradeDocId] = useState<number | null>(null);
  const [batchEndorseOpen, setBatchEndorseOpen] = useState(false);

  const schoolNames = useMemo(() => {
    const names = new Set<string>();
    for (const item of detail?.items || []) {
      if (item.scholar.school_name) names.add(item.scholar.school_name);
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [detail?.items]);

  const verifiedReadyItems = useMemo(
    () =>
      (detail?.items || []).filter(
        (item) => item.submission?.review_stage === "VERIFIED_READY",
      ),
    [detail?.items],
  );

  const pendingAuditItemsCount = useMemo(
    () =>
      (detail?.items || []).filter(
        (item) => item.submission?.review_stage === "PENDING_AUDIT",
      ).length,
    [detail?.items],
  );

  const verifiedTotalAmount = useMemo(
    () =>
      verifiedReadyItems.reduce(
        (sum, item) => sum + Number(item.submission?.total_assessment ?? 0),
        0,
      ),
    [verifiedReadyItems],
  );

  const filteredItems = useMemo(() => {
    const q = scholarSearch.trim().toLowerCase();
    return (detail?.items || []).filter((item) => {
      if (schoolFilter !== "ALL" && item.scholar.school_name !== schoolFilter)
        return false;

      if (statusFilter === "COVERED_ALL") {
        if (item.status === "NOT_APPLICABLE") return false;
      } else if (statusFilter === "MISSING_ALL") {
        if (!CONTACTABLE_STATUSES.has(item.status)) return false;
      } else if (statusFilter === "STALLED_REVISIONS") {
        if (!(item.status === "NEEDS_ACTION" && item.revision?.is_stalled)) {
          return false;
        }
      } else if (statusFilter === "SUBMITTED_LATE") {
        if (
          !(
            item.status === "SUBMITTED" &&
            (item.is_late || item.submission?.is_late)
          )
        ) {
          return false;
        }
      } else if (
        statusFilter === "PENDING_AUDIT" ||
        statusFilter === "VERIFIED_READY" ||
        statusFilter === "ENDORSED"
      ) {
        if (item.submission?.review_stage !== statusFilter) return false;
      } else if (statusFilter !== "ALL" && item.status !== statusFilter) {
        return false;
      }

      if (q) {
        const hay = [
          item.scholar.name,
          item.scholar.email,
          item.scholar.school_name,
          item.scholar.course_of_study,
          item.scholar.student_number,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [detail?.items, statusFilter, schoolFilter, scholarSearch]);

  const selectableItems = useMemo(
    () => filteredItems.filter((item) => CONTACTABLE_STATUSES.has(item.status)),
    [filteredItems],
  );

  const selectedTargets = useMemo(
    () => filteredItems.filter((item) => selectedKeys.has(item.row_key)),
    [filteredItems, selectedKeys],
  );

  const toggleSelectAll = (checked: boolean) => {
    if (!checked) {
      setSelectedKeys(new Set());
      return;
    }
    setSelectedKeys(new Set(selectableItems.map((i) => i.row_key)));
  };

  const toggleRow = (rowKey: string, checked: boolean) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (checked) next.add(rowKey);
      else next.delete(rowKey);
      return next;
    });
  };

  const handleRemoveExemption = async (item: DeadlineComplianceItem) => {
    setRemovingExemptKey(item.row_key);
    try {
      await removeDeadlineExemption(item.deadline_id, item.scholar.profile_id);
      toast.success(`Exemption removed for ${item.scholar.name}.`);
      onRefresh();
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Failed to remove exemption.",
      );
    } finally {
      setRemovingExemptKey(null);
    }
  };

  if (loading && !detail) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-52 w-full rounded-2xl" />
        <Skeleton className="h-72 w-full rounded-2xl" />
      </div>
    );
  }

  if (!detail) {
    return (
      <Card className="rounded-2xl border-line bg-white shadow-2xs">
        <CardContent className="p-12 text-center space-y-2">
          <CalendarClock className="size-9 mx-auto text-muted-foreground/50" />
          <h3 className="text-sm font-bold text-navy">Select a Deadline</h3>
          <p className="text-xs text-muted-foreground max-w-md mx-auto">
            Choose a deadline from the list on the left to inspect its details
            and view all scholars covered by it.
          </p>
        </CardContent>
      </Card>
    );
  }

  const { deadline, overridden_schools: overriddenSchools, summary } = detail;
  const reqLabel =
    deadline.requirement_type === "GRADES"
      ? "Term Grades (CCG)"
      : "Start-of-Term Enrollment (COR & SOA)";
  const dueDate = new Date(deadline.due_date);
  const dueLabel = dueDate.toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const effectiveCutMs =
    dueDate.getTime() + (deadline.grace_period_days || 0) * 86400000;
  const effectiveLabel = new Date(effectiveCutMs).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div className="space-y-4">
      {/* Selected Deadline Details + Summary */}
      <Card className="rounded-2xl border-line bg-white shadow-2xs">
        <CardContent className="p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge
                  className={`text-[11px] font-semibold ${
                    deadline.requirement_type === "GRADES"
                      ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                      : "bg-teal-50 text-[#0a4f42] border-teal-200"
                  }`}
                >
                  {reqLabel}
                </Badge>
                <Badge
                  variant="outline"
                  className={`text-[11px] font-semibold ${
                    deadline.is_active
                      ? "bg-emerald-50/60 text-emerald-800 border-emerald-200"
                      : "bg-slate-100 text-muted-foreground border-slate-200"
                  }`}
                >
                  {deadline.is_active ? "Active" : "Paused"}
                </Badge>
                {deadline.is_optional_term && (
                  <Badge className="bg-indigo-50 text-indigo-800 border-indigo-200 text-[11px] font-semibold">
                    Optional Term
                  </Badge>
                )}
              </div>

              <h2 className="text-base sm:text-lg font-bold text-navy leading-snug">
                {deadline.title ||
                  `${reqLabel} — A.Y. ${deadline.academic_year} ${deadline.semester}`}
              </h2>
              <p className="text-xs text-muted-foreground">
                A.Y. {deadline.academic_year} • {deadline.semester}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busyAction}
                onClick={() => onToggleActive(deadline)}
                className="h-8 gap-1.5 rounded-lg border-line text-xs text-navy"
              >
                <Power className="size-3.5" />
                {deadline.is_active ? "Pause" : "Activate"}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busyAction}
                onClick={() => onEdit(deadline)}
                className="h-8 gap-1.5 rounded-lg border-line text-xs text-navy"
              >
                <Edit2 className="size-3.5" />
                Edit
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busyAction}
                onClick={() => setDeleteConfirmOpen(true)}
                className="h-8 gap-1.5 rounded-lg border-rose-200 text-xs text-rose-700 hover:bg-rose-50 hover:text-rose-800"
              >
                <Trash2 className="size-3.5" />
                Delete
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-line bg-[#FAF9F7] p-3.5 text-xs">
            <div>
              <span className="text-[10px] font-bold uppercase text-muted-foreground block">
                Due Date
              </span>
              <span className="font-bold text-navy">{dueLabel}</span>
              {deadline.grace_period_days > 0 && (
                <span className="block text-[11px] text-muted-foreground">
                  +{deadline.grace_period_days}d grace (cutoff {effectiveLabel})
                </span>
              )}
            </div>

            <div>
              <span className="text-[10px] font-bold uppercase text-muted-foreground block">
                School Scope
              </span>
              <span className="font-bold text-navy inline-flex items-center gap-1">
                <Building2 className="size-3.5 text-muted-foreground" />
                {deadline.school?.school_name || "All Schools (Default)"}
              </span>
            </div>

            <div>
              <span className="text-[10px] font-bold uppercase text-muted-foreground block">
                Created By
              </span>
              <span className="font-semibold text-navy">
                {deadline.created_by_name || "Coordinator"}
              </span>
              <span className="block text-[11px] text-muted-foreground">
                Updated{" "}
                {new Date(deadline.updated_at).toLocaleDateString("en-PH", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </span>
            </div>
          </div>

          {deadline.instructions && (
            <div className="rounded-xl border border-line bg-white px-3.5 py-2.5 text-xs text-muted-foreground">
              <strong className="text-navy">Instructions for scholars:</strong>{" "}
              {deadline.instructions}
            </div>
          )}

          {overriddenSchools.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-sky-200 bg-sky-50/70 px-3.5 py-2.5 text-xs text-sky-950">
              <Info className="size-4 text-sky-700 shrink-0" />
              <span>
                Scholars from{" "}
                <strong>
                  {overriddenSchools.map((o) => o.school_name).join(", ")}
                </strong>{" "}
                follow their school-specific override instead of this All
                Schools deadline:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {overriddenSchools.map((ov) => (
                  <button
                    key={ov.deadline_id}
                    type="button"
                    onClick={() => onSelectDeadline(ov.deadline_id)}
                    className="rounded-full border border-sky-300 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-sky-900 hover:bg-sky-100"
                  >
                    View {ov.school_name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <div className="rounded-xl border border-line bg-[#FAF9F7] px-3 py-2 text-center">
              <span className="text-[10px] font-bold uppercase text-muted-foreground block">
                Covered
              </span>
              <span className="text-lg font-black text-navy">
                {summary.covered_count}
              </span>
              {(summary.on_hold_count ?? 0) > 0 && (
                <span className="text-[10px] font-medium text-violet-700 block">
                  {summary.on_hold_count} on hold / locked
                </span>
              )}
            </div>
            <div className="rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-2 text-center">
              <span className="text-[10px] font-bold uppercase text-rose-700 block">
                Overdue
              </span>
              <span className="text-lg font-black text-rose-900">
                {summary.overdue_count}
              </span>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-center">
              <span className="text-[10px] font-bold uppercase text-amber-800 block">
                Pending / Due
              </span>
              <span className="text-lg font-black text-amber-950">
                {summary.missing_count}
              </span>
              {(summary.stalled_revisions_count ?? 0) > 0 && (
                <span className="text-[10px] font-medium text-rose-700 block">
                  {summary.stalled_revisions_count} stalled{" "}
                  {(summary.stalled_revisions_count ?? 0) === 1
                    ? "revision"
                    : "revisions"}
                </span>
              )}
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-center">
              <span className="text-[10px] font-bold uppercase text-emerald-700 block">
                Submitted
              </span>
              <span className="text-lg font-black text-emerald-900">
                {summary.submitted_count}
              </span>
              {(summary.verified_ready_count ?? 0) > 0 &&
                deadline.requirement_type === "ENROLLMENT" && (
                  <span className="text-[10px] font-medium text-indigo-700 block">
                    {summary.verified_ready_count} ready to endorse
                  </span>
                )}
              {(summary.submitted_late_count ?? 0) > 0 && (
                <span className="text-[10px] font-medium text-orange-700 block">
                  {summary.submitted_late_count} submitted late
                </span>
              )}
              {summary.currently_enrolled_count > 0 && (
                <span className="text-[10px] font-medium text-sky-700 block">
                  +{summary.currently_enrolled_count} currently enrolled
                </span>
              )}
            </div>
            <div className="rounded-xl border border-line bg-[#FAF9F7] px-3 py-2 text-center col-span-2 sm:col-span-1">
              <span className="text-[10px] font-bold uppercase text-muted-foreground block">
                Contacted
              </span>
              <span className="text-lg font-black text-navy">
                {summary.contacted_count}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Batch Endorsement Bar for Start-of-Term Enrollment Deadlines */}
      {deadline.requirement_type === "ENROLLMENT" &&
        (verifiedReadyItems.length > 0 || pendingAuditItemsCount > 0) && (
          <div className="rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50/90 via-white to-teal-50/70 px-4 py-3.5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-950">
                  <CheckCircle2 className="size-4 text-indigo-600 shrink-0" />
                  {verifiedReadyItems.length > 0
                    ? `${verifiedReadyItems.length} ${verifiedReadyItems.length === 1 ? "scholar" : "scholars"} verified & ready for Grantor endorsement`
                    : "Submitted enrollments awaiting document audit"}
                </span>
                {pendingAuditItemsCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setStatusFilter((prev) =>
                        prev === "PENDING_AUDIT"
                          ? "COVERED_ALL"
                          : "PENDING_AUDIT",
                      );
                      setSelectedKeys(new Set());
                    }}
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                      statusFilter === "PENDING_AUDIT"
                        ? "border-teal-700 bg-[#0a4f42] text-white"
                        : "border-teal-300 bg-teal-50 text-[#0a4f42] hover:bg-teal-100"
                    }`}
                  >
                    {pendingAuditItemsCount} awaiting audit
                  </button>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground">
                {verifiedReadyItems.length > 0 ? (
                  <>
                    Total verified assessment:{" "}
                    <strong className="text-navy">
                      ₱
                      {verifiedTotalAmount.toLocaleString("en-PH", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </strong>
                    . Late submissions verified later can be endorsed in a
                    subsequent batch.
                  </>
                ) : (
                  "Verify each scholar's COR & SOA documents below to queue them for one-click Grantor endorsement."
                )}
              </p>
            </div>

            {verifiedReadyItems.length > 0 && (
              <Button
                type="button"
                size="sm"
                onClick={() => setBatchEndorseOpen(true)}
                className="h-9 rounded-xl bg-[#0a4f42] hover:bg-[#083c32] text-white text-xs font-bold px-4 gap-1.5 shadow-xs shrink-0"
              >
                <Send className="size-3.5" />
                Endorse Verified to Grantor ({verifiedReadyItems.length})
              </Button>
            )}
          </div>
        )}

      {/* Covered Scholars Table Card */}
      <Card className="rounded-2xl border-line bg-white overflow-hidden shadow-2xs">
        <div className="p-4 border-b border-line space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="size-4 text-navy" />
              <h3 className="text-sm font-bold text-navy">
                Scholars Covered by This Deadline ({filteredItems.length})
              </h3>
            </div>

            {selectedTargets.length > 0 && (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setContactTargets(selectedTargets);
                  setContactOpen(true);
                }}
                className="h-8.5 gap-1.5 rounded-lg bg-navy px-3.5 text-xs font-semibold text-white hover:bg-navy/90 self-start sm:self-auto"
              >
                <Send className="size-3.5" />
                Contact Selected ({selectedTargets.length})
              </Button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="size-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                value={scholarSearch}
                onChange={(e) => setScholarSearch(e.target.value)}
                placeholder="Search covered scholars..."
                className="h-9 pl-8 text-xs bg-white"
              />
            </div>

            <Select
              value={statusFilter}
              onValueChange={(v) => {
                setStatusFilter(v);
                setSelectedKeys(new Set());
              }}
            >
              <SelectTrigger className="h-9! w-[215px] text-xs bg-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="COVERED_ALL">
                  All Covered Scholars
                </SelectItem>
                <SelectItem value="PENDING_AUDIT">
                  Submitted · Awaiting Audit
                </SelectItem>
                {deadline.requirement_type === "ENROLLMENT" && (
                  <SelectItem value="VERIFIED_READY">
                    Verified · Ready to Endorse
                  </SelectItem>
                )}
                <SelectItem value="ENDORSED">
                  {deadline.requirement_type === "GRADES"
                    ? "Verified Grades"
                    : "Endorsed to Grantor"}
                </SelectItem>
                <SelectItem value="MISSING_ALL">
                  Needs Follow-Up (All Missing)
                </SelectItem>
                <SelectItem value="OVERDUE">Overdue Only</SelectItem>
                <SelectItem value="UPCOMING">Upcoming (≤ 7 days)</SelectItem>
                <SelectItem value="NOT_SUBMITTED">Not Submitted</SelectItem>
                <SelectItem value="NEEDS_ACTION">
                  Needs Re-submission
                </SelectItem>
                <SelectItem value="STALLED_REVISIONS">
                  Stalled Revisions (&gt;3d)
                </SelectItem>
                <SelectItem value="CURRENTLY_ENROLLED">
                  Currently Enrolled
                </SelectItem>
                <SelectItem value="ON_HOLD">On Hold / Locked</SelectItem>
                <SelectItem value="SUBMITTED">Submitted</SelectItem>
                <SelectItem value="SUBMITTED_LATE">Submitted Late</SelectItem>
                <SelectItem value="EXEMPT">Exempt</SelectItem>
                <SelectItem value="NOT_APPLICABLE">
                  Not Applicable ({summary.not_applicable_count})
                </SelectItem>
                <SelectItem value="ALL">
                  All in School Scope ({summary.total_in_scope})
                </SelectItem>
              </SelectContent>
            </Select>

            {schoolNames.length > 1 && (
              <Select value={schoolFilter} onValueChange={setSchoolFilter}>
                <SelectTrigger className="h-9! w-[190px] text-xs bg-white">
                  <SelectValue placeholder="All Schools" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Schools</SelectItem>
                  {schoolNames.map((name) => (
                    <SelectItem key={name} value={name}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        </div>

        <CardContent className="p-0">
          {loading ? (
            <div className="p-5 space-y-3">
              <Skeleton className="h-12 w-full rounded-xl" />
              <Skeleton className="h-12 w-full rounded-xl" />
              <Skeleton className="h-12 w-full rounded-xl" />
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="p-10 text-center text-xs text-muted-foreground">
              No scholars match the current filters for this deadline.
            </div>
          ) : (
            <ScrollArea className="w-full max-h-[560px] [&_[data-slot=table-container]]:overflow-visible">
              <Table className="w-full">
                <TableHeader className="bg-[#FAF9F7] sticky top-0 z-10">
                  <TableRow>
                    <TableHead className="w-10 text-center">
                      <Checkbox
                        checked={
                          selectableItems.length > 0 &&
                          selectedTargets.length === selectableItems.length
                        }
                        onCheckedChange={(v) => toggleSelectAll(v === true)}
                        disabled={selectableItems.length === 0}
                      />
                    </TableHead>
                    <TableHead className="text-xs font-bold text-navy">
                      Scholar
                    </TableHead>
                    <TableHead className="text-xs font-bold text-navy">
                      School &amp; Program
                    </TableHead>
                    <TableHead className="text-xs font-bold text-navy">
                      Status
                    </TableHead>
                    <TableHead className="text-xs font-bold text-navy">
                      Last Contacted
                    </TableHead>
                    <TableHead className="w-16 text-xs font-bold text-navy text-right">
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredItems.map((item) => {
                    const canContact = CONTACTABLE_STATUSES.has(item.status);
                    const isSelected = selectedKeys.has(item.row_key);
                    const convoId = item.last_follow_up?.conversation_id;

                    const enrollmentDocId =
                      deadline.requirement_type === "ENROLLMENT" &&
                      typeof item.submission?.enrollment_id === "number"
                        ? item.submission.enrollment_id
                        : null;
                    const gradeDocId =
                      deadline.requirement_type === "GRADES" &&
                      typeof item.submission?.grade_document_id === "number"
                        ? item.submission.grade_document_id
                        : null;
                    const isPendingAudit =
                      item.submission?.review_stage === "PENDING_AUDIT";

                    const canExempt =
                      item.status !== "EXEMPT" &&
                      item.status !== "SUBMITTED" &&
                      item.status !== "CURRENTLY_ENROLLED" &&
                      item.status !== "ON_HOLD" &&
                      item.status !== "NOT_APPLICABLE";
                    const canUnexempt = item.status === "EXEMPT";

                    const hasPrimaryActions =
                      enrollmentDocId !== null ||
                      gradeDocId !== null ||
                      canContact ||
                      Boolean(convoId);
                    const hasExemptionAction = canExempt || canUnexempt;
                    const hasAnyAction =
                      hasPrimaryActions || hasExemptionAction;

                    return (
                      <TableRow
                        key={item.row_key}
                        className="hover:bg-[#FAF9F7]/70"
                      >
                        <TableCell className="w-10 text-center align-top pt-3">
                          <Checkbox
                            checked={isSelected}
                            disabled={!canContact}
                            onCheckedChange={(v) =>
                              toggleRow(item.row_key, v === true)
                            }
                          />
                        </TableCell>
                        <TableCell className="whitespace-normal align-top min-w-[175px] max-w-[230px]">
                          <div className="font-semibold text-xs text-navy break-words leading-snug">
                            {item.scholar.name}
                          </div>
                          <div className="text-[11px] text-muted-foreground break-all leading-snug mt-0.5">
                            {item.scholar.email}
                            {item.scholar.student_number
                              ? ` · ${item.scholar.student_number}`
                              : ""}
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-normal align-top min-w-[165px] max-w-[225px]">
                          <div className="text-xs font-medium text-navy break-words leading-snug">
                            {item.scholar.school_name}
                          </div>
                          <div className="text-[11px] text-muted-foreground break-words leading-snug mt-0.5">
                            {item.scholar.course_of_study || "—"}
                            {item.scholar.year_level
                              ? ` · Year ${item.scholar.year_level}`
                              : ""}
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-normal align-top min-w-[205px] max-w-[280px]">
                          <div className="space-y-1">
                            <DeadlineStatusBadge item={item} />
                            <div className="text-[11px] text-muted-foreground break-words leading-snug">
                              {item.status_detail}
                            </div>
                            {item.status === "NEEDS_ACTION" &&
                              item.revision?.revision_due_date && (
                                <div className="text-[11px] text-muted-foreground leading-snug">
                                  Revision window:{" "}
                                  {new Date(
                                    item.revision.revision_due_date,
                                  ).toLocaleDateString("en-PH", {
                                    month: "short",
                                    day: "numeric",
                                    year: "numeric",
                                  })}
                                </div>
                              )}
                            {item.status === "SUBMITTED" &&
                              item.submission?.submitted_at && (
                                <div className="text-[11px] text-muted-foreground leading-snug">
                                  Submitted{" "}
                                  {new Date(
                                    item.submission.submitted_at,
                                  ).toLocaleDateString("en-PH", {
                                    month: "short",
                                    day: "numeric",
                                    year: "numeric",
                                  })}
                                </div>
                              )}
                            {deadline.requirement_type === "ENROLLMENT" &&
                              item.submission?.total_assessment !== null &&
                              item.submission?.total_assessment !==
                                undefined && (
                                <div className="text-[11px] font-semibold text-navy leading-snug">
                                  Assessment: ₱
                                  {Number(
                                    item.submission.total_assessment,
                                  ).toLocaleString("en-PH", {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                  })}
                                  {item.submission.total_units
                                    ? ` · ${item.submission.total_units} units`
                                    : ""}
                                </div>
                              )}
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-normal align-top min-w-[125px] max-w-[160px]">
                          {item.last_follow_up ? (
                            <div className="text-[11px] leading-snug">
                              <span className="font-semibold text-navy inline-flex items-center gap-1 flex-wrap">
                                <span>
                                  {item.follow_up_count}x ·{" "}
                                  {new Date(
                                    item.last_follow_up.created_at,
                                  ).toLocaleDateString("en-PH", {
                                    month: "short",
                                    day: "numeric",
                                  })}
                                </span>
                                {item.last_follow_up.is_automated && (
                                  <span className="rounded bg-indigo-50 border border-indigo-200 px-1 py-0 text-[9px] font-bold uppercase text-indigo-700">
                                    Auto
                                  </span>
                                )}
                              </span>
                              <span className="text-muted-foreground block break-words mt-0.5">
                                {item.last_follow_up.channels.length > 0
                                  ? item.last_follow_up.channels.join(", ")
                                  : "Reminder"}
                              </span>
                            </div>
                          ) : (
                            <span className="text-[11px] text-muted-foreground">
                              Not yet contacted
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="w-16 text-right align-top">
                          {hasAnyAction ? (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={`Actions for ${item.scholar.name}`}
                                  className="size-8 rounded-lg text-navy hover:bg-[#eef1f5]"
                                >
                                  <MoreHorizontal className="size-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent
                                align="end"
                                className="w-48 bg-white"
                              >
                                {enrollmentDocId !== null && (
                                  <DropdownMenuItem
                                    onClick={() =>
                                      setAuditEnrollmentId(enrollmentDocId)
                                    }
                                    className={
                                      isPendingAudit
                                        ? "font-semibold text-[#0a4f42]"
                                        : "text-navy"
                                    }
                                  >
                                    {isPendingAudit ? (
                                      <>
                                        <FileCheck2 className="size-3.5" />
                                        <span>Verify Docs</span>
                                      </>
                                    ) : (
                                      <>
                                        <Eye className="size-3.5" />
                                        <span>View Docs</span>
                                      </>
                                    )}
                                  </DropdownMenuItem>
                                )}

                                {gradeDocId !== null && (
                                  <DropdownMenuItem
                                    onClick={() =>
                                      setAuditGradeDocId(gradeDocId)
                                    }
                                    className={
                                      isPendingAudit
                                        ? "font-semibold text-[#0a4f42]"
                                        : "text-navy"
                                    }
                                  >
                                    {isPendingAudit ? (
                                      <>
                                        <FileCheck2 className="size-3.5" />
                                        <span>Verify CCG</span>
                                      </>
                                    ) : (
                                      <>
                                        <Eye className="size-3.5" />
                                        <span>View CCG</span>
                                      </>
                                    )}
                                  </DropdownMenuItem>
                                )}

                                {canContact && (
                                  <DropdownMenuItem
                                    onClick={() => {
                                      setContactTargets([item]);
                                      setContactOpen(true);
                                    }}
                                    className="text-navy"
                                  >
                                    <MessageSquare className="size-3.5" />
                                    <span>Contact Scholar</span>
                                  </DropdownMenuItem>
                                )}

                                {convoId && (
                                  <DropdownMenuItem
                                    asChild
                                    className="text-navy"
                                  >
                                    <Link
                                      href={`${chatBasePath}?conversationId=${convoId}`}
                                    >
                                      <ExternalLink className="size-3.5" />
                                      <span>Open Chat</span>
                                    </Link>
                                  </DropdownMenuItem>
                                )}

                                {hasPrimaryActions && hasExemptionAction && (
                                  <DropdownMenuSeparator />
                                )}

                                {canUnexempt && (
                                  <DropdownMenuItem
                                    disabled={
                                      removingExemptKey === item.row_key
                                    }
                                    onClick={() => handleRemoveExemption(item)}
                                    className="text-muted-foreground"
                                  >
                                    <Undo2 className="size-3.5" />
                                    <span>Remove Exemption</span>
                                  </DropdownMenuItem>
                                )}

                                {canExempt && (
                                  <DropdownMenuItem
                                    onClick={() => setExemptItem(item)}
                                    className="text-muted-foreground"
                                  >
                                    <ShieldOff className="size-3.5" />
                                    <span>Mark as Exempt</span>
                                  </DropdownMenuItem>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          ) : (
                            <span className="inline-block px-2 text-xs text-muted-foreground/60">
                              —
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              <ScrollBar orientation="horizontal" />
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={deleteConfirmOpen}
        onOpenChange={(next) => !busyAction && setDeleteConfirmOpen(next)}
      >
        <DialogContent className="sm:max-w-md rounded-2xl border-line bg-white">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-navy">
              Delete Submission Deadline?
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              This will permanently remove{" "}
              <strong>
                {reqLabel} (A.Y. {deadline.academic_year} {deadline.semester})
              </strong>{" "}
              along with its exemption records and follow-up history.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busyAction}
              onClick={() => setDeleteConfirmOpen(false)}
              className="h-9 rounded-lg text-xs"
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={busyAction}
              onClick={async () => {
                await onDelete(deadline);
                setDeleteConfirmOpen(false);
              }}
              className="h-9 rounded-lg bg-rose-700 text-xs font-semibold text-white hover:bg-rose-800 gap-1.5"
            >
              {busyAction ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Trash2 className="size-3.5" />
              )}
              Delete Deadline
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ContactMissingScholarDialog
        open={contactOpen}
        onOpenChange={setContactOpen}
        targets={contactTargets}
        onSent={() => {
          setSelectedKeys(new Set());
          onRefresh();
        }}
      />

      <ExemptScholarDialog
        open={Boolean(exemptItem)}
        onOpenChange={(open) => !open && setExemptItem(null)}
        item={exemptItem}
        onSaved={onRefresh}
      />

      <EnrollmentAuditDrawer
        enrollmentId={auditEnrollmentId}
        open={auditEnrollmentId !== null}
        onClose={() => setAuditEnrollmentId(null)}
        onReviewed={onRefresh}
      />

      <GradeAuditDrawer
        documentId={auditGradeDocId}
        open={auditGradeDocId !== null}
        onClose={() => setAuditGradeDocId(null)}
        onReviewed={onRefresh}
      />

      <BatchEndorseDialog
        open={batchEndorseOpen}
        onOpenChange={setBatchEndorseOpen}
        verifiedItems={verifiedReadyItems}
        academicYear={deadline.academic_year}
        semester={deadline.semester}
        onEndorsed={onRefresh}
      />
    </div>
  );
}
