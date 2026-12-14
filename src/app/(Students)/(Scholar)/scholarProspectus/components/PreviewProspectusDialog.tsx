"use client";

import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { generatePreviewPageUrls } from "@/app/(Students)/(Applicants)/ApplicantsApplication/components/DocumentReviewDialog/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { ScholarBaselineState, ScholarProspectus } from "@/lib/api/baseline";

interface PreviewProspectusDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  prospectus: ScholarProspectus | null | undefined;
  metrics: ScholarBaselineState["metrics"] | undefined;
  baselineStatus: string;
  isFrozen: boolean;
  onReplace: () => void;
}

interface ProspectusFlag {
  level: "error" | "warn";
  title: string;
  description: string;
}

export function PreviewProspectusDialog({
  open,
  onOpenChange,
  prospectus,
  metrics,
  baselineStatus,
  isFrozen,
  onReplace,
}: PreviewProspectusDialogProps) {
  const doc = prospectus?.document;
  const [activePage, setActivePage] = useState(0);
  const [validUrls, setValidUrls] = useState<string[]>([]);

  const isPdf = Boolean(
    doc?.file_type?.toLowerCase().includes("pdf") || doc?.file_url?.toLowerCase().includes(".pdf"),
  );

  const candidateUrls = useMemo(() => {
    if (!doc?.file_url || isPdf) return [];
    return generatePreviewPageUrls(doc.file_url, doc.file_type);
  }, [doc?.file_url, doc?.file_type, isPdf]);

  useEffect(() => {
    if (!open) return;
    setActivePage(0);

    if (isPdf || candidateUrls.length <= 1) {
      setValidUrls(candidateUrls);
      return;
    }

    setValidUrls([candidateUrls[0]]);
    let mounted = true;
    Promise.all(
      candidateUrls.map((url, idx) => {
        if (idx === 0) return Promise.resolve({ url, ok: true });
        return new Promise<{ url: string; ok: boolean }>((resolve) => {
          const img = new window.Image();
          img.onload = () => resolve({ url, ok: true });
          img.onerror = () => resolve({ url, ok: false });
          img.src = url;
        });
      }),
    ).then((results) => {
      if (!mounted) return;
      const okUrls = results.filter((r) => r.ok).map((r) => r.url);
      setValidUrls(okUrls.length > 0 ? okUrls : [candidateUrls[0]]);
    });

    return () => {
      mounted = false;
    };
  }, [open, isPdf, candidateUrls]);

  const flags = useMemo<ProspectusFlag[]>(() => {
    const list: ProspectusFlag[] = [];
    if (!doc || !prospectus) return list;

    if (doc.rejection_reason) {
      list.push({
        level: "error",
        title: "Document Flagged / Action Required",
        description: doc.rejection_reason,
      });
    }

    const extracted = doc.extracted_data as Record<string, unknown> | null | undefined;
    const forensic = extracted?.forensic_analysis as Record<string, unknown> | undefined;
    const rawFlags = Array.isArray(extracted?.validation_flags)
      ? (extracted.validation_flags as string[])
      : Array.isArray(forensic?.flags)
        ? (forensic.flags as string[])
        : [];

    for (const flag of rawFlags) {
      if (!flag) continue;
      list.push({
        level: "warn",
        title: "Verification Flag Detected",
        description: String(flag).replace(/_/g, " "),
      });
    }

    const totalSubjects = metrics?.total_subjects ?? prospectus.subjects?.length ?? 0;
    const creditedSubjects = metrics?.credited_subjects ?? 0;

    if (totalSubjects === 0) {
      list.push({
        level: "error",
        title: "No Subjects Extracted",
        description:
          "No curriculum subjects were extracted from this document. Please replace it with a clearer scan or PDF.",
      });
    } else {
      if (totalSubjects < 10) {
        list.push({
          level: "warn",
          title: `Low Subject Count (${totalSubjects} detected)`,
          description:
            "Very few subjects were extracted. Verify that all pages of your prospectus were included before submitting.",
        });
      }
      if (creditedSubjects === 0) {
        list.push({
          level: "warn",
          title: "No Credited Subjects / Grades Detected",
          description:
            "None of the scanned subjects are marked as credited/passed. If you have completed courses with grades, replace this with your evaluated prospectus showing credited grades.",
        });
      }
    }

    return list;
  }, [doc, prospectus, metrics]);

  const canReplace = !isFrozen;
  const currentImgUrl = validUrls[activePage] ?? doc?.file_url ?? "";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[92dvh] max-h-[92dvh] w-[95vw] max-w-5xl! flex-col gap-0 overflow-hidden rounded-2xl border-line bg-white p-0">
        <DialogHeader className="shrink-0 border-b border-line px-5 py-4 pr-12">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-tint text-navy">
                <FileText className="size-4.5" />
              </span>
              <div className="min-w-0">
                <DialogTitle className="text-base font-bold text-navy truncate">
                  Submitted Prospectus Preview
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground truncate">
                  {doc?.file_name || "Curriculum Prospectus"}
                  {doc?.file_size ? ` · ${doc.file_size}` : ""}
                  {doc?.uploaded_at
                    ? ` · Uploaded ${new Date(doc.uploaded_at).toLocaleDateString("en-PH", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}`
                    : ""}
                </DialogDescription>
              </div>
            </div>

            {doc?.file_url && (
              <Button asChild variant="outline" size="sm" className="h-8 gap-1.5 text-xs text-navy">
                <a href={doc.file_url} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="size-3.5" />
                  Open Original
                </a>
              </Button>
            )}
          </div>
        </DialogHeader>

        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-12">
          {/* Left: Document Preview */}
          <div className="lg:col-span-7 flex flex-col min-h-[260px] bg-slate-950 border-b lg:border-b-0 lg:border-r border-line overflow-hidden">
            <div className="relative flex-1 min-h-0 flex items-center justify-center p-3 overflow-auto">
              {doc?.file_url ? (
                isPdf ? (
                  <iframe
                    src={`${doc.file_url}#toolbar=0`}
                    title={doc.file_name || "Submitted Prospectus"}
                    className="h-full w-full min-h-[340px] rounded-md border-0 bg-white"
                  />
                ) : (
                  <div className="relative h-full w-full min-h-[340px]">
                    <Image
                      src={currentImgUrl}
                      alt={doc.file_name || "Submitted Prospectus Preview"}
                      fill
                      unoptimized
                      className="object-contain"
                    />
                  </div>
                )
              ) : (
                <p className="text-xs text-slate-400">No document preview available.</p>
              )}
            </div>

            {!isPdf && validUrls.length > 1 && (
              <div className="flex items-center justify-between border-t border-slate-800 bg-slate-900 px-4 py-2 text-xs text-slate-200">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={activePage === 0}
                  onClick={() => setActivePage((p) => Math.max(0, p - 1))}
                  className="h-7 gap-1 text-xs text-slate-200 hover:bg-slate-800"
                >
                  <ChevronLeft className="size-3.5" />
                  Prev
                </Button>
                <span>
                  Page {activePage + 1} of {validUrls.length}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={activePage >= validUrls.length - 1}
                  onClick={() => setActivePage((p) => Math.min(validUrls.length - 1, p + 1))}
                  className="h-7 gap-1 text-xs text-slate-200 hover:bg-slate-800"
                >
                  Next
                  <ChevronRight className="size-3.5" />
                </Button>
              </div>
            )}
          </div>

          {/* Right: Summary & Flags */}
          <div className="lg:col-span-5 flex flex-col min-h-0 overflow-y-auto p-5 space-y-4 bg-[#FAF9F7]">
            {/* Extracted Details */}
            <div className="rounded-xl border border-line bg-white p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-navy text-sm">Extracted Curriculum Summary</span>
                {doc?.status && (
                  <Badge variant="outline" className="text-[10px] font-semibold">
                    {doc.status.replace(/_/g, " ")}
                  </Badge>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <div>
                  <span className="text-[11px] text-muted-foreground block">Program</span>
                  <span className="font-semibold text-navy">{prospectus?.course_name || "—"}</span>
                </div>
                <div>
                  <span className="text-[11px] text-muted-foreground block">Curriculum Year</span>
                  <span className="font-semibold text-navy">{prospectus?.curriculum_year || "—"}</span>
                </div>
                <div>
                  <span className="text-[11px] text-muted-foreground block">Subjects Scanned</span>
                  <span className="font-semibold text-navy">
                    {metrics?.total_subjects ?? prospectus?.subjects?.length ?? 0} courses (
                    {metrics?.total_units ?? prospectus?.total_units ?? 0} units)
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-muted-foreground block">Credited Subjects</span>
                  <span className="font-semibold text-emerald-700">
                    {metrics?.credited_subjects ?? 0} credited ({metrics?.credited_units ?? 0} units)
                  </span>
                </div>
              </div>
            </div>

            {/* Flags & Advisories */}
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-navy">
                <ShieldAlert className="size-4 text-navy" />
                <span>Document Flags & Checks</span>
              </div>

              {flags.length === 0 ? (
                <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/80 p-3.5 text-xs text-emerald-950">
                  <CheckCircle2 className="size-4 text-emerald-700 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">No flags detected</p>
                    <p className="text-[11px] text-emerald-800 mt-0.5 leading-relaxed">
                      Your curriculum prospectus and credited subjects look ready for Coordinator verification.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  {flags.map((flag) => (
                    <div
                      key={`${flag.level}-${flag.title}-${flag.description}`}
                      className={`flex items-start gap-2.5 rounded-xl border p-3 text-xs ${
                        flag.level === "error"
                          ? "border-rose-200 bg-rose-50 text-rose-950"
                          : "border-amber-200 bg-amber-50 text-amber-950"
                      }`}
                    >
                      {flag.level === "error" ? (
                        <AlertCircle className="size-4 text-rose-600 shrink-0 mt-0.5" />
                      ) : (
                        <AlertTriangle className="size-4 text-amber-600 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <p className="font-bold">{flag.title}</p>
                        <p className="text-[11px] mt-0.5 leading-relaxed opacity-90">{flag.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <DialogFooter className="shrink-0 flex-row items-center justify-between gap-2 border-t border-line bg-white px-5 py-3.5">
          <p className="text-[11px] text-muted-foreground hidden sm:block">
            {canReplace
              ? baselineStatus === "PENDING_COORDINATOR_REVIEW"
                ? "Your prospectus is still under Coordinator review — you can replace it with a clearer or updated copy before it is locked."
                : "Need to upload a clearer or evaluated copy? You can replace it before submitting for review."
              : "Verified and locked curriculum baseline."}
          </p>
          <div className="flex items-center gap-2 ml-auto">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="h-9 rounded-lg border-line px-4 text-xs font-semibold text-navy"
            >
              Close
            </Button>
            {canReplace && (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  onOpenChange(false);
                  onReplace();
                }}
                className="h-9 gap-1.5 rounded-lg bg-navy px-4 text-xs font-semibold text-white hover:bg-navy/90"
              >
                <RefreshCw className="size-3.5" />
                Replace Prospectus
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
