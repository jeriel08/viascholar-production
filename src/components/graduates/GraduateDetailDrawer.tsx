"use client";

import { Award, ExternalLink, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArchiveReasonBadge } from "@/components/archive/ArchiveReasonBadge";
import { formatArchiveDate } from "@/components/archive/types";
import { useToast } from "@/components/ToastContext";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useAuth } from "@/contexts/AuthContext";
import { ApiError } from "@/lib/api";
import { type GraduatedScholarProfile, restoreScholar } from "@/lib/api/archive";

interface GraduateDetailDrawerProps {
  graduate: GraduatedScholarProfile | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRestored: () => void;
}

function InfoTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="p-3 rounded-lg bg-muted/40 border border-border/60 space-y-0.5 min-w-0">
      <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</span>
      <div className="text-xs font-bold text-foreground break-words">{value || "—"}</div>
    </div>
  );
}

function formatPhp(amount: number): string {
  return `₱${(amount || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function GraduateDetailDrawer({ graduate, open, onOpenChange, onRestored }: GraduateDetailDrawerProps) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [restoring, setRestoring] = useState(false);
  const [confirmRestore, setConfirmRestore] = useState(false);

  const canRestore = user?.role === "ADMIN" || user?.role === "GRANTOR";

  useEffect(() => {
    if (!open) {
      setRestoring(false);
      setConfirmRestore(false);
    }
  }, [open]);

  if (!graduate) return null;

  const fullName = `${graduate.first_name} ${graduate.last_name}`.trim() || "Graduated Scholar";
  const initials = `${graduate.first_name?.[0] ?? ""}${graduate.last_name?.[0] ?? ""}`.toUpperCase() || "GR";
  const schoolName = graduate.school_name || graduate.school?.school_name || "Unassigned";
  const notes = graduate.archive_notes || "Completed degree requirements under the scholarship program.";

  async function handleRestore() {
    if (!graduate) return;
    setRestoring(true);
    try {
      const result = await restoreScholar(graduate.profile_id);
      showToast(result.message || "Scholar restored to active status.", "success");
      setConfirmRestore(false);
      onOpenChange(false);
      onRestored();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : "Failed to restore scholar.", "error");
      setConfirmRestore(false);
    } finally {
      setRestoring(false);
    }
  }

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className="w-full sm:max-w-md overflow-y-auto p-6 space-y-5">
          <SheetHeader className="pb-3 border-b border-border space-y-3">
            <div className="flex items-center gap-3">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-800">
                {initials}
              </div>
              <div className="min-w-0">
                <SheetTitle className="text-base font-bold text-foreground truncate">{fullName}</SheetTitle>
                <p className="text-xs text-muted-foreground truncate">
                  {graduate.course_of_study || graduate.user.email}
                </p>
              </div>
            </div>
          </SheetHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Alumni Overview
              </span>
              <div className="grid grid-cols-2 gap-2.5">
                <InfoTile
                  label="Graduation Class"
                  value={graduate.graduation_year ? `Class of ${graduate.graduation_year}` : "—"}
                />
                <InfoTile label="Graduated On" value={formatArchiveDate(graduate.archived_at)} />
                <InfoTile label="School" value={schoolName} />
                <InfoTile label="Scholarship Track" value={graduate.scholarship_track?.replaceAll("_", " ") ?? "—"} />
                <InfoTile label="Student No." value={graduate.student_number ?? "—"} />
                <InfoTile label="Email" value={graduate.user.email} />
                <InfoTile
                  label="Tenure"
                  value={graduate.active_years_span ? `SY ${graduate.active_years_span}` : "—"}
                />
                <InfoTile
                  label="Terms Completed"
                  value={`${graduate.terms_completed} ${graduate.terms_completed === 1 ? "term" : "terms"}`}
                />
                <InfoTile label="Total Support" value={formatPhp(graduate.total_disbursed)} />
                <InfoTile
                  label="Latest GWA"
                  value={graduate.latest_gpa != null ? graduate.latest_gpa.toFixed(2) : "—"}
                />
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-emerald-50/40 border border-emerald-200/70 text-xs text-muted-foreground space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <ArchiveReasonBadge reason={graduate.archive_reason} />
                <Badge variant="outline" className="text-[10px] border-emerald-200 bg-white text-emerald-800">
                  <Award className="mr-1 size-3" />
                  Alumni Record
                </Badge>
              </div>
              <span className="font-semibold text-foreground">Graduation Notes:</span>
              <p className="text-[11px] leading-relaxed">{notes}</p>
            </div>

            <div className="space-y-2 pt-1">
              <Button asChild className="w-full h-10 bg-navy hover:bg-navy/90 text-white! text-xs font-semibold gap-2">
                <Link href={`/Graduates/${graduate.profile_id}`} className="text-white!">
                  <ExternalLink className="size-4" />
                  Open Full Academic Dossier
                </Link>
              </Button>

              {canRestore && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full justify-center gap-1.5 text-xs h-9 border-line text-muted-foreground hover:bg-tint hover:text-navy"
                  onClick={() => setConfirmRestore(true)}
                  disabled={restoring}
                >
                  <RotateCcw className="size-3.5" />
                  {restoring ? "Restoring..." : "Restore to Active Scholars"}
                </Button>
              )}
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <AlertDialog open={confirmRestore} onOpenChange={setConfirmRestore}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Restore “{fullName}” to active scholars?</AlertDialogTitle>
            <AlertDialogDescription>
              Only use this if this scholar was marked as graduated by mistake. The scholar will return to active lists
              and the graduation record will be cleared. Linked historical terms remain intact.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={restoring}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRestore}
              disabled={restoring}
              className="bg-navy text-white hover:bg-navy/90"
            >
              {restoring ? "Restoring..." : "Confirm Restore"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
