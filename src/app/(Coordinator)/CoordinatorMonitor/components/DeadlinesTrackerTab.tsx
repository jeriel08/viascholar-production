"use client";

import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Edit2,
  ExternalLink,
  MessageSquare,
  Plus,
  Send,
  ShieldOff,
  Undo2,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { DeadlineFormDialog } from "@/components/deadlines/DeadlineFormDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ApiError } from "@/lib/api";
import {
  type DeadlineComplianceItem,
  type DeadlineComplianceResponse,
  type DeadlineRequirementType,
  removeDeadlineExemption,
  type SubmissionDeadline,
} from "@/lib/api/deadlines";
import { ContactMissingScholarDialog } from "./ContactMissingScholarDialog";
import { ExemptScholarDialog } from "./ExemptScholarDialog";

interface DeadlinesTrackerTabProps {
  data: DeadlineComplianceResponse | null;
  loading: boolean;
  searchQuery?: string;
  onFilterTermChange: (academicYear: string, semester: string) => void;
  onRefresh: () => void;
}

const SEMESTER_OPTIONS = ["1st Semester", "2nd Semester", "Summer", "3rd Semester"] as const;
const CONTACTABLE_STATUSES = new Set(["OVERDUE", "NEEDS_ACTION", "UPCOMING", "NOT_SUBMITTED"]);

function renderStatusBadge(item: DeadlineComplianceItem) {
  switch (item.status) {
    case "OVERDUE":
      return (
        <Badge className="bg-rose-100 text-rose-800 border-rose-200 text-[11px] font-semibold">
          Overdue · {item.days_overdue}d
        </Badge>
      );
    case "NEEDS_ACTION":
      return (
        <Badge className="bg-amber-100 text-amber-900 border-amber-300 text-[11px] font-semibold">
          Needs Re-submission
        </Badge>
      );
    case "UPCOMING":
      return (
        <Badge className="bg-amber-50 text-amber-800 border-amber-200 text-[11px] font-semibold">
          Due in {item.days_remaining}d
        </Badge>
      );
    case "NOT_SUBMITTED":
      return (
        <Badge variant="outline" className="border-line text-navy text-[11px] font-semibold">
          Pending ({item.days_remaining}d left)
        </Badge>
      );
    case "SUBMITTED":
      return (
        <Badge className="bg-emerald-50 text-emerald-800 border-emerald-200 text-[11px] font-semibold gap-1">
          <CheckCircle2 className="size-3" /> Submitted
        </Badge>
      );
    case "CURRENTLY_ENROLLED":
      return (
        <Badge className="bg-sky-50 text-sky-800 border-sky-200 text-[11px] font-semibold">
          Currently Enrolled
        </Badge>
      );
    case "EXEMPT":
      return (
        <Badge className="bg-slate-100 text-slate-700 border-slate-200 text-[11px] font-semibold">
          Exempt
        </Badge>
      );
    default:
      return (
        <Badge variant="outline" className="border-line text-muted-foreground text-[11px]">
          Not Applicable
        </Badge>
      );
  }
}

export function DeadlinesTrackerTab({
  data,
  loading,
  searchQuery = "",
  onFilterTermChange,
  onRefresh,
}: DeadlinesTrackerTabProps) {
  const [reqFilter, setReqFilter] = useState<"ALL" | DeadlineRequirementType>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("MISSING_ALL");
  const [schoolFilter, setSchoolFilter] = useState<string>("ALL");

  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [deadlineDialogOpen, setDeadlineDialogOpen] = useState(false);
  const [editingDeadline, setEditingDeadline] = useState<SubmissionDeadline | null>(null);
  const [defaultReqForNew, setDefaultReqForNew] = useState<DeadlineRequirementType>("ENROLLMENT");

  const [contactOpen, setContactOpen] = useState(false);
  const [contactTargets, setContactTargets] = useState<DeadlineComplianceItem[]>([]);
  const [exemptItem, setExemptItem] = useState<DeadlineComplianceItem | null>(null);
  const [removingExemptKey, setRemovingExemptKey] = useState<string | null>(null);

  const ayOptions = useMemo(() => {
    const set = new Set<string>();
    for (const ay of data?.available_academic_years || []) {
      if (ay) set.add(ay);
    }
    for (const ay of data?.active_term?.valid_academic_years || []) {
      if (ay) set.add(ay);
    }
    if (data?.academic_year) set.add(data.academic_year);
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [data?.available_academic_years, data?.active_term?.valid_academic_years, data?.academic_year]);

  const schoolNames = useMemo(() => {
    const names = new Set<string>();
    for (const item of data?.items || []) {
      if (item.scholar.school_name) names.add(item.scholar.school_name);
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [data?.items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (data?.items || []).filter((item) => {
      if (reqFilter !== "ALL" && item.requirement_type !== reqFilter) return false;
      if (schoolFilter !== "ALL" && item.scholar.school_name !== schoolFilter) return false;

      if (statusFilter === "MISSING_ALL") {
        if (!CONTACTABLE_STATUSES.has(item.status)) return false;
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
  }, [data?.items, reqFilter, statusFilter, schoolFilter, searchQuery]);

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
      toast.error(err instanceof ApiError ? err.message : "Failed to remove exemption.");
    } finally {
      setRemovingExemptKey(null);
    }
  };

  const activeDeadlines = data?.deadlines || [];
  const enrollmentDeadlines = activeDeadlines.filter((d) => d.requirement_type === "ENROLLMENT");
  const gradesDeadlines = activeDeadlines.filter((d) => d.requirement_type === "GRADES");
  const summary = data?.summary;

  return (
    <div className="space-y-4">
      {/* Term Header + Deadline Quick Setup */}
      <Card className="rounded-2xl border-line bg-white shadow-2xs">
        <CardContent className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <CalendarClock className="size-4.5 text-navy" />
                <h3 className="text-sm sm:text-base font-bold text-navy">Submission Deadlines &amp; Compliance</h3>
              </div>
              <p className="text-xs text-muted-foreground">
                Track who has submitted Enrollment or Term Grades for the selected term, and follow up with delayed
                scholars.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={data?.academic_year || ""}
                onValueChange={(ay) => ay && onFilterTermChange(ay, data?.semester || "1st Semester")}
              >
                <SelectTrigger className="h-9 w-[140px] text-xs bg-white">
                  <SelectValue placeholder="Academic Year" />
                </SelectTrigger>
                <SelectContent>
                  {ayOptions.map((ay) => (
                    <SelectItem key={ay} value={ay}>
                      A.Y. {ay}
                      {ay === data?.active_term?.effective_academic_year ? " (Active)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={data?.semester || "1st Semester"}
                onValueChange={(sem) => onFilterTermChange(data?.academic_year || "", sem)}
              >
                <SelectTrigger className="h-9 w-[145px] text-xs bg-white">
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

              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setEditingDeadline(null);
                  setDefaultReqForNew("ENROLLMENT");
                  setDeadlineDialogOpen(true);
                }}
                className="h-9 gap-1.5 rounded-lg bg-navy px-3.5 text-xs font-semibold text-white hover:bg-navy/90"
              >
                <Plus className="size-3.5" />
                Set Deadline
              </Button>
            </div>
          </div>

          {/* Active Enrollment & Grades Deadlines Strip */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[
              {
                label: "Enrollment (COR & SOA)",
                reqType: "ENROLLMENT" as const,
                list: enrollmentDeadlines,
              },
              {
                label: "Term Grades (CCG)",
                reqType: "GRADES" as const,
                list: gradesDeadlines,
              },
            ].map((bucket) => (
              <div
                key={bucket.reqType}
                className="rounded-xl border border-line bg-[#FAF9F7] px-3.5 py-2.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <span className="text-xs font-bold text-navy block">{bucket.label}</span>
                  {bucket.list.length === 0 ? (
                    <p className="text-[11px] text-muted-foreground">No deadline set for this term.</p>
                  ) : (
                    <div className="space-y-1">
                      {bucket.list.map((d) => (
                        <div key={d.deadline_id} className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <Badge variant="outline" className="bg-white text-[10px] font-semibold">
                            {d.school?.school_name || "All Schools"}
                          </Badge>
                          <span className="font-semibold text-navy">
                            {new Date(d.due_date).toLocaleDateString("en-PH", {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}
                          </span>
                          {d.grace_period_days > 0 && (
                            <span className="text-muted-foreground">(+{d.grace_period_days}d grace)</span>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingDeadline(d);
                              setDeadlineDialogOpen(true);
                            }}
                            title="Edit deadline"
                            className="text-muted-foreground hover:text-navy inline-flex items-center"
                          >
                            <Edit2 className="size-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {bucket.list.length === 0 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditingDeadline(null);
                      setDefaultReqForNew(bucket.reqType);
                      setDeadlineDialogOpen(true);
                    }}
                    className="h-7.5 text-[11px] font-semibold border-line bg-white text-navy shrink-0"
                  >
                    + Set Due Date
                  </Button>
                )}
              </div>
            ))}
          </div>

          {/* Summary KPI Strip */}
          {summary && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <div className="rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-2 text-center">
                <span className="text-[10px] font-bold uppercase text-rose-700 block">Overdue</span>
                <span className="text-lg font-black text-rose-900">{summary.overdue_count}</span>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-center">
                <span className="text-[10px] font-bold uppercase text-amber-800 block">Pending / Missing</span>
                <span className="text-lg font-black text-amber-950">{summary.missing_count}</span>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-center">
                <span className="text-[10px] font-bold uppercase text-emerald-700 block">Submitted</span>
                <span className="text-lg font-black text-emerald-900">{summary.submitted_count}</span>
                {(summary.currently_enrolled_count ?? 0) > 0 && (
                  <span className="text-[10px] font-medium text-sky-700 block">
                    +{summary.currently_enrolled_count} currently enrolled
                  </span>
                )}
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-center">
                <span className="text-[10px] font-bold uppercase text-slate-600 block">Exempt / N/A</span>
                <span className="text-lg font-black text-slate-900">
                  {summary.exempt_count + summary.not_applicable_count}
                </span>
              </div>
              <div className="rounded-xl border border-line bg-[#FAF9F7] px-3 py-2 text-center col-span-2 sm:col-span-1">
                <span className="text-[10px] font-bold uppercase text-muted-foreground block">Contacted</span>
                <span className="text-lg font-black text-navy">{summary.contacted_count}</span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Filters + Bulk Action Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-line bg-white p-0.5 text-xs">
            {(
              [
                { value: "ALL", label: "All Requirements" },
                { value: "ENROLLMENT", label: "Enrollment" },
                { value: "GRADES", label: "Term Grades" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  setReqFilter(opt.value);
                  setSelectedKeys(new Set());
                }}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                  reqFilter === opt.value ? "bg-navy text-white" : "text-muted-foreground hover:text-navy"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <Select
            value={statusFilter}
            onValueChange={(v) => {
              setStatusFilter(v);
              setSelectedKeys(new Set());
            }}
          >
            <SelectTrigger className="h-8.5 w-[185px] text-xs bg-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="MISSING_ALL">Needs Follow-Up (All Missing)</SelectItem>
              <SelectItem value="OVERDUE">Overdue Only</SelectItem>
              <SelectItem value="UPCOMING">Upcoming (≤ 7 days)</SelectItem>
              <SelectItem value="NOT_SUBMITTED">Not Submitted</SelectItem>
              <SelectItem value="NEEDS_ACTION">Needs Re-submission</SelectItem>
              <SelectItem value="SUBMITTED">Submitted</SelectItem>
              <SelectItem value="CURRENTLY_ENROLLED">Currently Enrolled</SelectItem>
              <SelectItem value="EXEMPT">Exempt</SelectItem>
              <SelectItem value="NOT_APPLICABLE">Not Applicable</SelectItem>
              <SelectItem value="ALL">All Statuses</SelectItem>
            </SelectContent>
          </Select>

          {schoolNames.length > 0 && (
            <Select value={schoolFilter} onValueChange={setSchoolFilter}>
              <SelectTrigger className="h-8.5 w-[180px] text-xs bg-white">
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

        {selectedTargets.length > 0 && (
          <Button
            type="button"
            size="sm"
            onClick={() => {
              setContactTargets(selectedTargets);
              setContactOpen(true);
            }}
            className="h-8.5 gap-1.5 rounded-lg bg-navy px-3.5 text-xs font-semibold text-white hover:bg-navy/90 self-start md:self-auto"
          >
            <Send className="size-3.5" />
            Contact Selected ({selectedTargets.length})
          </Button>
        )}
      </div>

      {/* Compliance Table */}
      <Card className="rounded-2xl border-line bg-white shadow-2xs overflow-hidden">
        <CardContent className="p-0">
          {loading ? (
            <div className="p-5 space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : activeDeadlines.length === 0 ? (
            <div className="p-10 text-center space-y-2.5">
              <AlertTriangle className="size-8 text-amber-600 mx-auto" />
              <h4 className="text-sm font-bold text-navy">
                No Deadlines Configured for A.Y. {data?.academic_year} {data?.semester}
              </h4>
              <p className="text-xs text-muted-foreground max-w-md mx-auto">
                Click <strong>Set Deadline</strong> above to configure an Enrollment or Term Grades cutoff date and start
                tracking missing submissions.
              </p>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="p-10 text-center space-y-1.5">
              <CheckCircle2 className="size-8 text-emerald-600 mx-auto" />
              <h4 className="text-sm font-bold text-navy">No matching records</h4>
              <p className="text-xs text-muted-foreground">
                No scholars match the selected filter criteria for this term.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-[#FAF9F7] text-[11px] uppercase tracking-wider text-muted-foreground">
                  <TableHead className="w-10 px-3">
                    <Checkbox
                      aria-label="Select all contactable scholars"
                      checked={selectableItems.length > 0 && selectableItems.every((i) => selectedKeys.has(i.row_key))}
                      onCheckedChange={(checked) => toggleSelectAll(checked === true)}
                    />
                  </TableHead>
                  <TableHead className="text-navy font-bold">Scholar</TableHead>
                  <TableHead className="text-navy font-bold">Requirement</TableHead>
                  <TableHead className="text-navy font-bold">Status</TableHead>
                  <TableHead className="text-navy font-bold">Last Follow-Up</TableHead>
                  <TableHead className="text-right text-navy font-bold px-4">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredItems.map((item) => {
                  const isContactable = CONTACTABLE_STATUSES.has(item.status);
                  const convoId = item.last_follow_up?.conversation_id;

                  return (
                    <TableRow key={item.row_key} className="text-xs">
                      <TableCell className="px-3">
                        <Checkbox
                          aria-label={`Select ${item.scholar.name}`}
                          disabled={!isContactable}
                          checked={selectedKeys.has(item.row_key)}
                          onCheckedChange={(checked) => toggleRow(item.row_key, checked === true)}
                        />
                      </TableCell>
                      <TableCell className="py-3">
                        <div className="font-semibold text-navy">{item.scholar.name}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {item.scholar.school_name}
                          {item.scholar.course_of_study ? ` · ${item.scholar.course_of_study}` : ""}
                        </div>
                      </TableCell>
                      <TableCell className="py-3">
                        <div className="font-semibold text-navy">
                          {item.requirement_type === "GRADES" ? "Term Grades (CCG)" : "Enrollment (COR/SOA)"}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          Due{" "}
                          {new Date(item.due_date).toLocaleDateString("en-PH", {
                            month: "short",
                            day: "numeric",
                          })}
                          {item.is_school_override && " · School Override"}
                        </div>
                      </TableCell>
                      <TableCell className="py-3 space-y-1">
                        <div>{renderStatusBadge(item)}</div>
                        <p className="text-[11px] text-muted-foreground max-w-[230px] truncate" title={item.status_detail}>
                          {item.status_detail}
                        </p>
                      </TableCell>
                      <TableCell className="py-3">
                        {item.last_follow_up ? (
                          <div className="space-y-0.5">
                            <span className="font-medium text-navy block">
                              {new Date(item.last_follow_up.created_at).toLocaleDateString("en-PH", {
                                month: "short",
                                day: "numeric",
                              })}
                            </span>
                            <span className="text-[10px] text-muted-foreground">
                              {item.last_follow_up.channels.join(" · ")}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[11px] text-muted-foreground">Not contacted</span>
                        )}
                      </TableCell>
                      <TableCell className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          {isContactable && (
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => {
                                setContactTargets([item]);
                                setContactOpen(true);
                              }}
                              className="h-7.5 gap-1 rounded-lg bg-navy px-2.5 text-[11px] font-semibold text-white hover:bg-navy/90"
                            >
                              <MessageSquare className="size-3" />
                              Contact
                            </Button>
                          )}

                          {convoId && (
                            <Button
                              asChild
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-7.5 gap-1 rounded-lg border-line px-2.5 text-[11px] text-navy"
                            >
                              <Link href={`/CoordinatorMessage?conversationId=${convoId}`}>
                                <ExternalLink className="size-3" />
                                Chat
                              </Link>
                            </Button>
                          )}

                          {item.status === "EXEMPT" ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={removingExemptKey === item.row_key}
                              onClick={() => handleRemoveExemption(item)}
                              title="Remove exemption"
                              className="h-7.5 gap-1 rounded-lg border-line px-2 text-[11px] text-muted-foreground hover:text-navy"
                            >
                              <Undo2 className="size-3" />
                              Un-exempt
                            </Button>
                          ) : (
                            item.status !== "SUBMITTED" &&
                            item.status !== "NOT_APPLICABLE" && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => setExemptItem(item)}
                                title="Mark as exempt / not enrolled this term"
                                className="h-7.5 gap-1 rounded-lg px-2 text-[11px] text-muted-foreground hover:text-navy"
                              >
                                <ShieldOff className="size-3" />
                                Exempt
                              </Button>
                            )
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <DeadlineFormDialog
        open={deadlineDialogOpen}
        onOpenChange={setDeadlineDialogOpen}
        editingDeadline={editingDeadline}
        defaultRequirementType={defaultReqForNew}
        defaultAcademicYear={data?.academic_year || ""}
        defaultSemester={data?.semester || "1st Semester"}
        academicYearOptions={ayOptions}
        onSaved={() => {
          setSelectedKeys(new Set());
          onRefresh();
        }}
      />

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
        onOpenChange={(next) => {
          if (!next) setExemptItem(null);
        }}
        item={exemptItem}
        onSaved={onRefresh}
      />
    </div>
  );
}
