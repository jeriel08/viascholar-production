"use client";

import { CalendarClock, Edit2, Plus, Power, Trash2, Users } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ConfirmDisableSettingDialog } from "@/components/settings/ConfirmDisableSettingDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useSocketEvent } from "@/contexts/SocketContext";
import { ApiError } from "@/lib/api";
import {
  deleteDeadline,
  listDeadlines,
  type SubmissionDeadline,
  updateDeadline,
} from "@/lib/api/deadlines";
import { DeadlineFormDialog } from "./DeadlineFormDialog";

interface SubmissionDeadlinesCardProps {
  canEdit?: boolean;
  className?: string;
}

export function SubmissionDeadlinesCard({ canEdit = true, className = "" }: SubmissionDeadlinesCardProps) {
  const [deadlines, setDeadlines] = useState<SubmissionDeadline[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<SubmissionDeadline | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [pendingPause, setPendingPause] = useState<SubmissionDeadline | null>(null);

  const loadDeadlines = useCallback(async () => {
    try {
      setLoading(true);
      const rows = await listDeadlines();
      setDeadlines(rows || []);
    } catch (err) {
      console.error("Failed to fetch deadlines:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDeadlines();
  }, [loadDeadlines]);

  useSocketEvent("deadline:updated", () => {
    loadDeadlines();
  });

  const handleToggleActive = async (d: SubmissionDeadline) => {
    setBusyId(d.deadline_id);
    try {
      await updateDeadline(d.deadline_id, { is_active: !d.is_active });
      toast.success(d.is_active ? "Deadline paused." : "Deadline activated.");
      loadDeadlines();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to update deadline.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (d: SubmissionDeadline) => {
    setBusyId(d.deadline_id);
    try {
      await deleteDeadline(d.deadline_id);
      toast.success("Deadline removed.");
      loadDeadlines();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to delete deadline.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <Card className={`rounded-[18px]! border-line bg-white shadow-va-sm ${className}`}>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3">
          <div className="flex items-start gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-tint text-navy">
              <CalendarClock className="size-4.5" />
            </span>
            <div>
              <CardTitle className="text-base font-bold text-navy">Requirement Submission Deadlines</CardTitle>
              <CardDescription className="text-xs">
                Set soft cutoffs for Enrollment (COR/SOA) and Term Grades (CCG) globally or per partner school.
              </CardDescription>
            </div>
          </div>

          {canEdit && (
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setEditing(null);
                setDialogOpen(true);
              }}
              className="h-8.5 gap-1.5 rounded-lg bg-navy px-3 text-xs font-semibold text-white hover:bg-navy/90 shrink-0"
            >
              <Plus className="size-3.5" />
              Set Deadline
            </Button>
          )}
        </CardHeader>

        <CardContent className="space-y-2.5">
          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-14 w-full rounded-xl" />
              <Skeleton className="h-14 w-full rounded-xl" />
            </div>
          ) : deadlines.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line bg-[#FAF9F7] p-5 text-center text-xs text-muted-foreground">
              No submission deadlines configured yet. Click <strong>Set Deadline</strong> to schedule Enrollment or
              Term Grades due dates.
            </div>
          ) : (
            deadlines.map((d) => {
              const dueLabel = new Date(d.due_date).toLocaleDateString("en-PH", {
                month: "short",
                day: "numeric",
                year: "numeric",
              });
              const reqLabel = d.requirement_type === "GRADES" ? "Term Grades (CCG)" : "Enrollment (COR & SOA)";
              const scopeLabel = d.school?.school_name || "All Schools";

              return (
                <div
                  key={d.deadline_id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-line bg-[#FAF9F7] px-3.5 py-2.5"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-bold text-navy">{reqLabel}</span>
                      <Badge variant="outline" className="text-[10px] font-semibold border-line bg-white">
                        A.Y. {d.academic_year} · {d.semester}
                      </Badge>
                      <Badge variant="secondary" className="text-[10px] font-medium">
                        {scopeLabel}
                      </Badge>
                      {d.is_optional_term && (
                        <Badge className="bg-indigo-50 text-indigo-800 border-indigo-200 text-[10px]">
                          Optional Term
                        </Badge>
                      )}
                      {!d.is_active && (
                        <Badge variant="outline" className="text-[10px] text-muted-foreground">
                          Paused
                        </Badge>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      Due: <strong className="text-navy">{dueLabel}</strong>
                      {d.grace_period_days > 0 ? ` (+${d.grace_period_days}d grace)` : ""}
                      {d.instructions ? ` · ${d.instructions}` : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                      className="h-7.5 gap-1 rounded-lg border-line bg-white px-2.5 text-[11px] font-semibold text-navy hover:bg-tint"
                    >
                      <Link href={`/Deadlines?deadlineId=${d.deadline_id}`}>
                        <Users className="size-3" />
                        View Scholars
                      </Link>
                    </Button>

                    {canEdit && (
                      <>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          disabled={busyId === d.deadline_id}
                          title={d.is_active ? "Pause deadline" : "Activate deadline"}
                          onClick={() => {
                            if (d.is_active) {
                              setPendingPause(d);
                            } else {
                              void handleToggleActive(d);
                            }
                          }}
                          className="text-muted-foreground hover:text-navy"
                        >
                          <Power className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          disabled={busyId === d.deadline_id}
                          title="Edit deadline"
                          onClick={() => {
                            setEditing(d);
                            setDialogOpen(true);
                          }}
                          className="text-muted-foreground hover:text-navy"
                        >
                          <Edit2 className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          disabled={busyId === d.deadline_id}
                          title="Delete deadline"
                          onClick={() => handleDelete(d)}
                          className="text-muted-foreground hover:text-rose-600"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      <DeadlineFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editingDeadline={editing}
        onSaved={loadDeadlines}
      />

      <ConfirmDisableSettingDialog
        open={Boolean(pendingPause)}
        onOpenChange={(open) => {
          if (!open) setPendingPause(null);
        }}
        settingLabel={
          pendingPause?.requirement_type === "GRADES" ? "Term Grades (CCG)" : "Enrollment (COR & SOA)"
        }
        title="Pause this submission deadline?"
        confirmLabel="Pause Deadline"
        cancelLabel="Keep Active"
        tone="warning"
        description={
          pendingPause
            ? `Pausing this ${pendingPause.requirement_type === "GRADES" ? "Term Grades (CCG)" : "Enrollment (COR & SOA)"} deadline turns it off for ${pendingPause.school?.school_name || "All Schools"} (A.Y. ${pendingPause.academic_year} · ${pendingPause.semester}) until you activate it again.`
            : ""
        }
        loading={pendingPause !== null && busyId === pendingPause.deadline_id}
        onConfirm={async () => {
          if (!pendingPause) return;
          await handleToggleActive(pendingPause);
          setPendingPause(null);
        }}
      />
    </>
  );
}
