"use client";

import {
  Archive,
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  GraduationCap,
  Mail,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { type ActiveScholar, GRADE_STATUS_COLORS, PAYMENT_STATUS_COLORS } from "@/components/Coordinatorshared";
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
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { useNotifications } from "@/contexts/NotificationContext";
import { ApiError } from "@/lib/api";
import {
  archiveReasonLabel,
  archiveScholar,
  SCHOLAR_ARCHIVE_REASONS,
  type ScholarArchiveReason,
} from "@/lib/api/archive";

interface ScholarMonitorDrawerProps {
  scholar: ActiveScholar | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onArchived?: () => void;
  detailsHref?: string;
}

export function ScholarMonitorDrawer({
  scholar,
  open,
  onOpenChange,
  onArchived,
  detailsHref,
}: ScholarMonitorDrawerProps) {
  const pathname = usePathname();
  const [view, setView] = useState<"overview" | "history">("overview");
  const { showToast } = useToast();
  const { refreshNotifications } = useNotifications();
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [graduationConfirmMode, setGraduationConfirmMode] = useState(false);
  const [archiveReason, setArchiveReason] = useState<ScholarArchiveReason>("GRADUATED");
  const [archiveNotes, setArchiveNotes] = useState("");
  const [archiving, setArchiving] = useState(false);

  useEffect(() => {
    if (open) {
      setView("overview");
      setConfirmArchive(false);
      setGraduationConfirmMode(false);
      setArchiveReason("GRADUATED");
      setArchiveNotes("");
      setArchiving(false);
    }
  }, [open]);

  if (!scholar) return null;

  async function handleArchive() {
    if (!scholar) return;
    setArchiving(true);
    try {
      await archiveScholar(scholar.id, {
        archive_reason: archiveReason,
        archive_notes: archiveNotes.trim() || undefined,
      });
      showToast(
        archiveReason === "GRADUATED" ? "Scholar status updated to Graduated!" : "Scholar archived successfully.",
        "success",
      );
      setConfirmArchive(false);
      setGraduationConfirmMode(false);
      onOpenChange(false);
      onArchived?.();
      if (archiveReason === "GRADUATED") {
        void refreshNotifications();
      }
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : "Failed to archive scholar.", "error");
      setConfirmArchive(false);
    } finally {
      setArchiving(false);
    }
  }

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className="w-full sm:max-w-md overflow-y-auto p-6 space-y-5">
          <SheetHeader className="pb-3 border-b border-border space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center text-sm">
                {scholar.initials}
              </div>
              <div>
                <SheetTitle className="text-base font-bold text-foreground">{scholar.name}</SheetTitle>
                <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                  <p className="text-xs text-muted-foreground">{scholar.course}</p>
                  {scholar.ready_for_graduation ? (
                    <Badge className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-800 border-none text-[10px] font-bold px-2 py-0">
                      <GraduationCap className="size-3" />
                      100% Prospectus · Ready to Graduate
                    </Badge>
                  ) : (
                    scholar.is_graduating && (
                      <Badge className="inline-flex items-center gap-1 rounded-full bg-teal-50 text-[#0a4f42] border border-teal-200 text-[10px] font-semibold px-2 py-0">
                        <GraduationCap className="size-3" />
                        Graduating
                      </Badge>
                    )
                  )}
                </div>
              </div>
            </div>
          </SheetHeader>

          {view === "overview" ? (
            <div className="space-y-4">
              {scholar.ready_for_graduation && (
                <div className="rounded-xl border border-emerald-300 bg-emerald-50/90 p-3.5 space-y-2.5">
                  <div className="flex items-start gap-2.5">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
                      <GraduationCap className="size-4" />
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-xs font-bold text-emerald-950">100% Prospectus Completed</p>
                      <p className="text-[11px] leading-relaxed text-emerald-900/90">
                        All curriculum subjects are passed/credited. Confirm graduation to update this scholar&apos;s
                        status to Graduated.
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      setGraduationConfirmMode(true);
                      setArchiveReason("GRADUATED");
                      setArchiveNotes("Completed 100% of prospectus requirements.");
                      setConfirmArchive(true);
                    }}
                    className="w-full h-8.5 gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                  >
                    <CheckCircle2 className="size-3.5" />
                    Confirm Graduation
                  </Button>
                </div>
              )}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Current Standing
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-3 rounded-lg bg-muted/40 border border-border/60 space-y-0.5">
                    <span className="text-[11px] text-muted-foreground">Current GWA</span>
                    <div className="text-lg font-bold text-foreground flex items-center gap-1.5">
                      {scholar.gwa}%
                      {scholar.trend === "up" ? (
                        <TrendingUp className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <TrendingDown className="w-4 h-4 text-rose-500" />
                      )}
                    </div>
                  </div>

                  <div className="p-3 rounded-lg bg-muted/40 border border-border/60 space-y-0.5">
                    <span className="text-[11px] text-muted-foreground">Disbursement</span>
                    <div className="text-base font-bold text-foreground">{scholar.disbursement}</div>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Semester Payment
                </span>
                <Card className="border-border bg-card shadow-xs">
                  <CardContent className="p-3.5 flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-xs text-foreground">{scholar.currentPayment.term}</div>
                      <div className="text-base font-bold text-primary">
                        ₱{scholar.currentPayment.amount.toLocaleString()}
                      </div>
                    </div>
                    <Badge
                      variant="secondary"
                      className="text-[11px] py-0.5"
                      style={{
                        backgroundColor: PAYMENT_STATUS_COLORS[scholar.currentPayment.status].bg,
                        color: PAYMENT_STATUS_COLORS[scholar.currentPayment.status].text,
                      }}
                    >
                      {scholar.currentPayment.status}
                    </Badge>
                  </CardContent>
                </Card>
              </div>

              <div className="flex flex-col gap-2 pt-1">
                <Button asChild variant="outline" size="sm" className="w-full justify-between text-xs h-9">
                  <Link
                    href={
                      detailsHref ??
                      (pathname?.startsWith("/grantMonitor")
                        ? `/grantMonitor/${scholar.id}`
                        : `/CoordinatorMonitor/${scholar.id}`)
                    }
                    onClick={() => onOpenChange(false)}
                  >
                    <span className="flex items-center gap-1.5">
                      <ExternalLink className="w-4 h-4 text-primary" />
                      View Full Details
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setView("history")}
                  className="w-full justify-between text-xs h-9"
                >
                  <span className="flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-primary" />
                    View Academic & Payment History
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </div>

              <div className="p-3.5 rounded-lg bg-muted/30 border border-border/60 text-xs text-muted-foreground space-y-1">
                <span className="font-semibold text-foreground">Monitoring Note:</span>
                <p className="text-[11px] leading-relaxed">
                  {scholar.health === "good" && "This scholar is meeting all retention requirements. No action needed."}
                  {scholar.health === "warn" &&
                    "Active probation or pending document upload. Regular follow-up recommended."}
                  {scholar.health === "bad" &&
                    "Academic audit requirement flagged. Action is required before disbursement can proceed."}
                </p>
              </div>

              <div className="flex flex-col gap-2 pt-1">
                <Button size="sm" className="w-full gap-1.5 bg-primary text-primary-foreground text-xs h-9">
                  <Mail className="w-4 h-4" />
                  Message Scholar
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full gap-1.5 text-xs h-9 text-bad border-bad/30 hover:bg-bad-bg"
                  onClick={() => {
                    setGraduationConfirmMode(false);
                    setArchiveReason("GRADUATED");
                    setArchiveNotes("");
                    setConfirmArchive(true);
                  }}
                  type="button"
                >
                  <Archive className="w-4 h-4" />
                  Archive Scholar
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setView("overview")}
                className="text-xs h-8 -ml-2 text-muted-foreground"
              >
                ← Back to overview
              </Button>

              <div className="space-y-2">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Grade History
                </span>
                <div className="space-y-1.5">
                  {scholar.gradeHistory.map((g) => (
                    <div
                      key={`${g.term}-${g.gwa}`}
                      className="p-2.5 rounded-md bg-muted/40 border border-border/60 flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="font-semibold text-foreground">{g.term}</div>
                        <div className="text-[11px] text-muted-foreground">GWA: {g.gwa}%</div>
                      </div>
                      <Badge
                        variant="secondary"
                        className="text-[10px] py-0"
                        style={{
                          backgroundColor: GRADE_STATUS_COLORS[g.status].bg,
                          color: GRADE_STATUS_COLORS[g.status].text,
                        }}
                      >
                        {g.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Payment History
                </span>
                <div className="space-y-1.5">
                  {scholar.paymentHistory.map((p) => (
                    <div
                      key={`${p.term}-${p.date}`}
                      className="p-2.5 rounded-md bg-muted/40 border border-border/60 flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="font-semibold text-foreground">{p.term}</div>
                        <div className="text-[11px] text-muted-foreground">{p.date}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-foreground">₱{p.amount.toLocaleString()}</div>
                        <Badge
                          variant="secondary"
                          className="text-[10px] py-0"
                          style={{
                            backgroundColor: PAYMENT_STATUS_COLORS[p.status].bg,
                            color: PAYMENT_STATUS_COLORS[p.status].text,
                          }}
                        >
                          {p.status}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      <AlertDialog
        open={confirmArchive}
        onOpenChange={(nextOpen) => {
          setConfirmArchive(nextOpen);
          if (!nextOpen) {
            setGraduationConfirmMode(false);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {graduationConfirmMode ? `Confirm Graduation for ${scholar.name}?` : `Archive ${scholar.name}?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {graduationConfirmMode
                ? "This scholar has completed 100% of their prospectus subjects. Confirming updates their status to Graduated, moves them to the Graduates directory, and notifies them."
                : "Archived scholars are hidden from active lists but never deleted. They keep all linked records, and the action can be undone from the Archive page. Choose the reason for archiving."}
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="space-y-3 py-1">
            {!graduationConfirmMode && (
              <Select value={archiveReason} onValueChange={(value) => setArchiveReason(value as ScholarArchiveReason)}>
                <SelectTrigger aria-label="Archive reason" className="h-10 text-sm w-full">
                  <SelectValue placeholder="Select a reason" />
                </SelectTrigger>
                <SelectContent>
                  {SCHOLAR_ARCHIVE_REASONS.map((r) => (
                    <SelectItem key={r} value={r}>
                      {archiveReasonLabel(r)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <Textarea
              value={archiveNotes}
              onChange={(e) => setArchiveNotes(e.target.value)}
              placeholder={
                graduationConfirmMode
                  ? "Optional graduation note (e.g. Completed BSIT curriculum, Batch 2026)"
                  : "Optional note (e.g. graduated in June 2026)"
              }
              className="text-sm resize-none min-h-[70px]"
            />
          </div>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={archiving}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleArchive}
              disabled={archiving}
              className={
                graduationConfirmMode
                  ? "bg-emerald-600 text-white hover:bg-emerald-700"
                  : "bg-navy text-white hover:bg-navy/90"
              }
            >
              {archiving
                ? graduationConfirmMode
                  ? "Confirming..."
                  : "Archiving..."
                : graduationConfirmMode
                  ? "Confirm Graduation"
                  : "Confirm Archive"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
