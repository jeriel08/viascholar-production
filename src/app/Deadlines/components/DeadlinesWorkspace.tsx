"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { DeadlineFormDialog } from "@/components/deadlines/DeadlineFormDialog";
import { useAuth } from "@/contexts/AuthContext";
import { useSocketEvent } from "@/contexts/SocketContext";
import { ApiError } from "@/lib/api";
import {
  type DeadlineDetailComplianceResponse,
  deleteDeadline,
  getDeadlineDetailCompliance,
  listDeadlines,
  runScheduledDeadlineReminders,
  type SubmissionDeadline,
  updateDeadline,
} from "@/lib/api/deadlines";
import { DeadlineDetailPanel } from "./DeadlineDetailPanel";
import { DeadlinesListSidebar } from "./DeadlinesListSidebar";

export function DeadlinesWorkspace() {
  const { user } = useAuth();
  const [deadlines, setDeadlines] = useState<SubmissionDeadline[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<DeadlineDetailComplianceResponse | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editingDeadline, setEditingDeadline] = useState<SubmissionDeadline | null>(null);
  const [busyAction, setBusyAction] = useState(false);
  const [runningReminders, setRunningReminders] = useState(false);

  const canRunReminders = user?.role === "ADMIN" || user?.role === "COORDINATOR";

  const chatBasePath =
    user?.role === "GRANTOR"
      ? "/grantMessage"
      : user?.role === "ADMIN"
        ? "/AdminMessage"
        : "/CoordinatorMessage";

  const selectDeadline = useCallback((id: number | null) => {
    setSelectedId(id);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (id) url.searchParams.set("deadlineId", String(id));
      else url.searchParams.delete("deadlineId");
      window.history.replaceState({}, "", url.toString());
    }
  }, []);

  const loadDeadlines = useCallback(
    async (preferredId?: number | null) => {
      try {
        setLoadingList(true);
        const rows = await listDeadlines({ include_summary: true });
        setDeadlines(rows || []);

        setSelectedId((prev) => {
          const urlParamId =
            typeof window !== "undefined"
              ? Number(new URLSearchParams(window.location.search).get("deadlineId"))
              : Number.NaN;
          const targetId =
            preferredId ?? (prev !== null ? prev : Number.isFinite(urlParamId) && urlParamId > 0 ? urlParamId : null);

          if (targetId && rows.some((r) => r.deadline_id === targetId)) {
            return targetId;
          }
          const firstActive = rows.find((r) => r.is_active) ?? rows[0] ?? null;
          return firstActive ? firstActive.deadline_id : null;
        });
      } catch (err) {
        console.error("Failed to fetch deadlines:", err);
      } finally {
        setLoadingList(false);
      }
    },
    [],
  );

  const loadDetail = useCallback(async (id: number | null) => {
    if (!id) {
      setDetail(null);
      return;
    }
    try {
      setLoadingDetail(true);
      const res = await getDeadlineDetailCompliance(id);
      setDetail(res);
    } catch (err) {
      console.error("Failed to load deadline details:", err);
      setDetail(null);
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    void loadDeadlines();
  }, [loadDeadlines]);

  useEffect(() => {
    void loadDetail(selectedId);
  }, [selectedId, loadDetail]);

  const refreshAll = useCallback(() => {
    void loadDeadlines(selectedId);
    void loadDetail(selectedId);
  }, [loadDeadlines, loadDetail, selectedId]);

  useSocketEvent("deadline:updated", refreshAll);
  useSocketEvent("deadline:followup_sent", refreshAll);
  useSocketEvent("enrollment:submitted_for_review", refreshAll);
  useSocketEvent("enrollment:verified", refreshAll);
  useSocketEvent("enrollment:approved", refreshAll);
  useSocketEvent("enrollment:changes_requested", refreshAll);
  useSocketEvent("grade_report:submitted", refreshAll);
  useSocketEvent("grade_report:verified", refreshAll);
  useSocketEvent("academic_change:requested", refreshAll);
  useSocketEvent("academic_change:reviewed", refreshAll);
  useSocketEvent("settings:academic_term_updated", refreshAll);

  const handleToggleActive = async (d: SubmissionDeadline) => {
    setBusyAction(true);
    try {
      await updateDeadline(d.deadline_id, { is_active: !d.is_active });
      toast.success(d.is_active ? "Deadline paused." : "Deadline activated.");
      refreshAll();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to update deadline.");
    } finally {
      setBusyAction(false);
    }
  };

  const handleDelete = async (d: SubmissionDeadline) => {
    setBusyAction(true);
    try {
      await deleteDeadline(d.deadline_id);
      toast.success("Deadline removed.");
      setSelectedId(null);
      await loadDeadlines(null);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to delete deadline.");
    } finally {
      setBusyAction(false);
    }
  };

  const handleRunReminders = async () => {
    if (runningReminders) return;
    setRunningReminders(true);
    try {
      const res = await runScheduledDeadlineReminders();
      if (res.sent_count > 0) {
        toast.success(
          `Sent ${res.sent_count} automated reminder${res.sent_count === 1 ? "" : "s"}${res.skipped_dedup_count > 0 ? ` (${res.skipped_dedup_count} already reminded)` : ""}.`,
        );
        refreshAll();
      } else {
        toast.info(
          res.skipped_dedup_count > 0
            ? `No new reminders due — ${res.skipped_dedup_count} already sent earlier.`
            : "No scholars match today's automated reminder milestones (3d before due, due day, 1d past grace, or stalled revision).",
        );
      }
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to run automated reminders.");
    } finally {
      setRunningReminders(false);
    }
  };

  return (
    <div className="px-5 pb-24 pt-5 md:px-10">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-4">
          <DeadlinesListSidebar
            deadlines={deadlines}
            loading={loadingList}
            selectedId={selectedId}
            onSelect={selectDeadline}
            onCreateNew={() => {
              setEditingDeadline(null);
              setFormOpen(true);
            }}
            onRunReminders={canRunReminders ? handleRunReminders : undefined}
            runningReminders={runningReminders}
          />
        </div>

        <div className="xl:col-span-8">
          <DeadlineDetailPanel
            key={selectedId ?? "empty"}
            detail={detail}
            loading={loadingDetail}
            busyAction={busyAction}
            chatBasePath={chatBasePath}
            onEdit={(d) => {
              setEditingDeadline(d);
              setFormOpen(true);
            }}
            onToggleActive={handleToggleActive}
            onDelete={handleDelete}
            onSelectDeadline={selectDeadline}
            onRefresh={refreshAll}
          />
        </div>
      </div>

      <DeadlineFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        editingDeadline={editingDeadline}
        onSaved={refreshAll}
      />
    </div>
  );
}
