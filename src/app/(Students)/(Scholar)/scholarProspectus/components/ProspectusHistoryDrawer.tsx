"use client";

import {
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  ExternalLink,
  FileText,
  GraduationCap,
  History,
  X,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getMyProspectusHistory,
  type ProspectusHistoryEntry,
  type ProspectusHistoryResponse,
  type ProspectusHistorySubject,
} from "@/lib/api/baseline";

interface ProspectusHistoryDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const ARCHIVE_REASON_LABELS: Record<string, string> = {
  PROGRAM_SHIFT: "Program Shift",
  SCHOOL_TRANSFER: "School Transfer",
  BOTH: "Shift & Transfer",
  PROSPECTUS_REPLACED: "Prospectus Replaced",
};

function groupHistorySubjects(subjects: ProspectusHistorySubject[]) {
  const groups: Record<number, Record<string, ProspectusHistorySubject[]>> = {};
  for (const sub of subjects) {
    const yr = sub.year_level || 1;
    const sem = sub.semester || "1st Semester";
    if (!groups[yr]) groups[yr] = {};
    if (!groups[yr][sem]) groups[yr][sem] = [];
    groups[yr][sem].push(sub);
  }
  const years = Object.keys(groups)
    .map(Number)
    .sort((a, b) => a - b);
  return { groups, years };
}

function SubjectStatusBadge({ status }: { status: string }) {
  switch (status) {
    case "PASSED":
    case "CREDITED":
      return (
        <Badge className="bg-emerald-50 text-emerald-800 border-emerald-200 text-[10px] font-semibold px-1.5 py-0 gap-0.5">
          <CheckCircle2 className="size-2.5 text-emerald-700" />
          {status === "PASSED" ? "Passed" : "Credited"}
        </Badge>
      );
    case "ENROLLED":
      return (
        <Badge className="bg-blue-50 text-blue-800 border-blue-200 text-[10px] font-semibold px-1.5 py-0 gap-0.5">
          <Clock className="size-2.5 text-blue-700" />
          Enrolled
        </Badge>
      );
    case "FAILED":
      return (
        <Badge className="bg-red-50 text-red-700 border-red-200 text-[10px] font-semibold px-1.5 py-0 gap-0.5">
          <XCircle className="size-2.5 text-red-700" />
          Failed
        </Badge>
      );
    default:
      return (
        <Badge variant="outline" className="border-line text-[10px] text-muted-foreground px-1.5 py-0">
          Untaken
        </Badge>
      );
  }
}

export function ProspectusHistoryDrawer({ open, onOpenChange }: ProspectusHistoryDrawerProps) {
  const [data, setData] = useState<ProspectusHistoryResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getMyProspectusHistory();
      setData(res);
      setExpandedId(res.history?.[0]?.history_id ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load prospectus history.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      loadHistory();
    }
  }, [open, loadHistory]);

  const historyList = useMemo(() => data?.history ?? [], [data?.history]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        showCloseButton={false}
        className="w-full sm:max-w-xl p-0 flex flex-col gap-0 border-l border-line bg-[#FAF9F7]"
      >
        <div className="shrink-0 flex items-start justify-between gap-3 border-b border-line bg-white px-5 py-4">
          <div className="flex items-start gap-3 min-w-0">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-tint text-navy">
              <History className="size-4.5" />
            </span>
            <div className="min-w-0">
              <SheetTitle className="text-base font-bold text-navy">Prospectus &amp; Program History</SheetTitle>
              <SheetDescription className="text-xs text-muted-foreground mt-0.5">
                View your archived programs, previous prospectus files, and recorded subject grades.
              </SheetDescription>
            </div>
          </div>

          <SheetClose asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Close history drawer"
              className="shrink-0 rounded-lg text-muted-foreground hover:text-navy"
            >
              <X className="size-4" />
            </Button>
          </SheetClose>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {data?.current_program && (
            <div className="rounded-xl border border-line bg-white p-3.5 flex items-start gap-2.5 shadow-2xs">
              <GraduationCap className="size-4 text-navy shrink-0 mt-0.5" />
              <div className="min-w-0 text-xs">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground block">
                  Current Active Program
                </span>
                <p className="font-bold text-navy truncate">
                  {data.current_program.course_of_study || "Degree Program Not Set"}
                </p>
                {data.current_program.school_name && (
                  <p className="text-[11px] text-muted-foreground truncate">{data.current_program.school_name}</p>
                )}
              </div>
            </div>
          )}

          {loading ? (
            <div className="space-y-3">
              <Skeleton className="h-24 w-full rounded-xl" />
              <Skeleton className="h-24 w-full rounded-xl" />
            </div>
          ) : error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900 space-y-2">
              <p className="font-semibold">Unable to load history</p>
              <p>{error}</p>
              <Button type="button" size="sm" variant="outline" onClick={loadHistory} className="h-7 text-xs">
                Retry
              </Button>
            </div>
          ) : historyList.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line bg-white p-8 text-center space-y-2">
              <div className="mx-auto flex size-11 items-center justify-center rounded-full bg-tint text-navy">
                <BookOpen className="size-5" />
              </div>
              <p className="text-sm font-bold text-navy">No Archived Programs Yet</p>
              <p className="text-xs text-muted-foreground max-w-sm mx-auto leading-relaxed">
                When you shift programs or transfer schools, your previous prospectus and earned grades are saved here for
                reference.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {historyList.map((entry: ProspectusHistoryEntry) => {
                const isExpanded = expandedId === entry.history_id;
                const { groups, years } = groupHistorySubjects(entry.subjects || []);
                const gradedCount = (entry.subjects || []).filter(
                  (s) => s.grade != null || s.status === "PASSED" || s.status === "CREDITED" || s.status === "FAILED",
                ).length;

                return (
                  <div
                    key={entry.history_id}
                    className="rounded-xl border border-line bg-white shadow-2xs overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : entry.history_id)}
                      className="w-full text-left p-4 flex items-start justify-between gap-3 hover:bg-[#FAF9F7]/70 transition-colors"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge className="bg-indigo-50 text-indigo-800 border-indigo-200 text-[10px] font-semibold">
                            {ARCHIVE_REASON_LABELS[entry.archive_reason] || "Archived Program"}
                          </Badge>
                          <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                            <Calendar className="size-3" />
                            {new Date(entry.archived_at).toLocaleDateString("en-PH", {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}
                          </span>
                        </div>

                        <h4 className="text-sm font-bold text-navy leading-snug">
                          {entry.course_code ? `${entry.course_code} · ` : ""}
                          {entry.course_name}
                        </h4>

                        <p className="text-[11px] text-muted-foreground">
                          {entry.school_name ? `${entry.school_name} · ` : ""}
                          Curriculum {entry.curriculum_year}
                        </p>

                        <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-navy">
                          <span>
                            <strong>{entry.subjects?.length ?? 0}</strong> subjects
                          </span>
                          <span>
                            <strong>{gradedCount}</strong> graded
                          </span>
                          <span>
                            <strong>{Number(entry.credited_units ?? 0).toFixed(1)}</strong> /{" "}
                            {Number(entry.total_units ?? 0).toFixed(1)} units earned
                          </span>
                        </div>
                      </div>

                      <span className="shrink-0 mt-1 text-muted-foreground">
                        {isExpanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                      </span>
                    </button>

                    {isExpanded && (
                      <div className="border-t border-line bg-[#FAF9F7] p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-navy flex items-center gap-1.5">
                            <FileText className="size-3.5" />
                            Archived Checklist &amp; Grades
                          </span>

                          {entry.document?.file_url && (
                            <Button asChild variant="outline" size="sm" className="h-7 gap-1 text-[11px] text-navy">
                              <a href={entry.document.file_url} target="_blank" rel="noopener noreferrer">
                                <ExternalLink className="size-3" />
                                View Uploaded File
                              </a>
                            </Button>
                          )}
                        </div>

                        {entry.source === "RECONSTRUCTED_PRE_SHIFT" && (
                          <p className="text-[11px] text-muted-foreground bg-white border border-line rounded-lg px-2.5 py-1.5">
                            Reconstructed from your pre-shift uploaded prospectus and submitted grade reports.
                          </p>
                        )}

                        {years.length === 0 ? (
                          <p className="text-xs text-muted-foreground italic py-2">
                            No subject rows were recorded on this archived entry.
                          </p>
                        ) : (
                          <div className="space-y-3">
                            {years.map((yr) => {
                              const semesters = Object.keys(groups[yr]);
                              return semesters.map((sem) => {
                                const semSubjects = groups[yr][sem];
                                return (
                                  <div
                                    key={`${yr}-${sem}`}
                                    className="rounded-lg border border-line bg-white overflow-hidden"
                                  >
                                    <div className="bg-tint/40 px-3 py-1.5 border-b border-line flex items-center justify-between text-[11px] font-bold text-navy">
                                      <span>
                                        Year {yr} · {sem}
                                      </span>
                                      <span className="font-medium text-muted-foreground">
                                        {semSubjects.reduce((acc, s) => acc + (Number(s.units) || 0), 0).toFixed(1)}{" "}
                                        units
                                      </span>
                                    </div>
                                    <div className="divide-y divide-line/60">
                                      {semSubjects.map((sub) => (
                                        <div
                                          key={`${yr}-${sem}-${sub.subject_code}-${sub.descriptive_title}`}
                                          className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                                        >
                                          <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-1.5">
                                              <span className="font-mono font-bold text-navy shrink-0">
                                                {sub.subject_code}
                                              </span>
                                              <span className="text-muted-foreground truncate">
                                                {sub.descriptive_title}
                                              </span>
                                            </div>
                                            {sub.credited_term && (
                                              <span className="text-[10px] text-muted-foreground block">
                                                Term: {sub.credited_term}
                                              </span>
                                            )}
                                          </div>
                                          <div className="flex items-center gap-2 shrink-0">
                                            <SubjectStatusBadge status={sub.status} />
                                            <span className="w-11 text-right font-mono font-bold text-navy">
                                              {sub.grade != null ? Number(sub.grade).toFixed(2) : "—"}
                                            </span>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                );
                              });
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
