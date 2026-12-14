"use client";

import { AlertTriangle, CheckCircle2, Eye, Loader2, RefreshCw, Sparkles } from "lucide-react";
import { useState } from "react";
import {
  createDefaultPageSlots,
  DocumentPageSlots,
  getOrderedSlotFiles,
  type PageSlot,
} from "@/components/documents/DocumentPageSlots";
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
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { type ScholarProspectus, uploadProspectus } from "@/lib/api/baseline";
import { timeExtraction } from "@/lib/extraction-timer";
import { ProspectusDocumentViewerDialog } from "./ProspectusDocumentViewerDialog";

interface Step2ProspectusUploadProps {
  existingProspectus?: ScholarProspectus | null;
  onSuccess: () => void | Promise<void>;
  onBack: () => void;
}

export function Step2ProspectusUpload({ existingProspectus, onSuccess, onBack }: Step2ProspectusUploadProps) {
  const needsReupload = existingProspectus?.document?.status === "NEEDS_REUPLOAD";
  const reuploadReason = existingProspectus?.document?.rejection_reason;

  const [slots, setSlots] = useState<PageSlot[]>(() => createDefaultPageSlots());
  const [uploading, setUploading] = useState(false);
  const [proceeding, setProceeding] = useState(false);
  const [showReplaceAlert, setShowReplaceAlert] = useState(false);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [extractedResult, setExtractedResult] = useState<ScholarProspectus | null>(
    needsReupload ? null : existingProspectus || null,
  );

  const orderedFiles = getOrderedSlotFiles(slots);

  const handleUpload = async () => {
    if (orderedFiles.length === 0) {
      setError("Please attach at least one prospectus document file.");
      return;
    }

    try {
      setUploading(true);
      setError(null);
      const formData = new FormData();
      for (const f of orderedFiles) {
        formData.append("files", f);
      }

      const res = await timeExtraction("Prospectus", () => uploadProspectus(formData), {
        files: orderedFiles,
        fileName: orderedFiles.map((f) => f.name).join(", "),
      });
      setExtractedResult(res.prospectus);
    } catch (err: unknown) {
      console.error("Prospectus extraction failed:", err);
      const msg = err instanceof Error ? err.message : "Failed to extract prospectus. Please try another file format.";
      setError(msg);
    } finally {
      setUploading(false);
    }
  };

  const handleConfirmReplace = () => {
    setExtractedResult(null);
    setSlots(createDefaultPageSlots());
    setError(null);
    setShowReplaceAlert(false);
  };

  const handleProceedToStep3 = async () => {
    if (proceeding) return;
    try {
      setProceeding(true);
      await onSuccess();
    } catch (err) {
      console.error("Failed to proceed to Step 3:", err);
    } finally {
      setProceeding(false);
    }
  };

  const subjects = extractedResult?.subjects || [];
  const creditedCount = subjects.filter((s) => s.status === "CREDITED" || s.status === "PASSED").length;
  const uploadedDoc = extractedResult?.document;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-navy tracking-tight">Upload Your Curriculum Prospectus</h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          Upload your official university curriculum evaluation sheet, portal program checklist, or catalog brochure
          with your credited subjects and grades included. Attach separate page scans (such as CamScanner photos) in
          numbered page slots or upload a single combined PDF.
        </p>
      </div>

      {needsReupload && !extractedResult && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-rose-300 bg-rose-50/90 p-4 text-xs text-rose-950">
          <AlertTriangle className="size-4 shrink-0 text-rose-700 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold">Coordinator Requested a Prospectus Re-upload</p>
            <p className="text-rose-900 leading-relaxed">
              {reuploadReason ||
                "Your previously uploaded prospectus was returned for correction. Please upload your official curriculum prospectus below."}
            </p>
          </div>
        </div>
      )}

      {/* When prospectus has already been extracted, hide the dropzones to prevent accidental overwrite */}
      {extractedResult ? (
        <div className="space-y-4 animate-in fade-in duration-200">
          <div className="rounded-2xl border border-good/25 bg-good-bg/30 p-5 sm:p-6 space-y-4 shadow-2xs">
            <div className="flex items-center justify-between gap-3 border-b border-good/15 pb-4">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <div className="size-11 rounded-xl bg-good-bg text-good flex items-center justify-center shrink-0 shadow-2xs">
                  <CheckCircle2 className="size-6 text-good" />
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-bold text-good block">Curriculum Prospectus Uploaded</span>
                  <p className="text-sm font-bold text-navy mt-0.5 truncate">{extractedResult.course_name}</p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5 ml-auto">
                {uploadedDoc?.file_url && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        aria-label="Preview Document"
                        onClick={() => setViewerOpen(true)}
                        className="size-9 rounded-xl border-line bg-white text-navy hover:bg-tint transition-all shadow-2xs cursor-pointer"
                      >
                        <Eye className="size-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="top" sideOffset={6}>
                      Preview Document
                    </TooltipContent>
                  </Tooltip>
                )}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label="Replace Prospectus"
                      onClick={() => setShowReplaceAlert(true)}
                      className="size-9 rounded-xl border-line bg-white text-navy hover:text-bad hover:border-bad/40 hover:bg-bad-bg/40 transition-all shadow-2xs cursor-pointer"
                    >
                      <RefreshCw className="size-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="top" sideOffset={6}>
                    Replace Prospectus
                  </TooltipContent>
                </Tooltip>
              </div>
            </div>

            {/* Extracted Details Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1 text-xs">
              <div className="p-3 rounded-xl bg-white border border-good/15 shadow-2xs">
                <span className="text-[10px] uppercase font-bold text-muted-foreground block">Degree Program</span>
                <p className="font-bold text-navy truncate mt-0.5">{extractedResult.course_name}</p>
              </div>
              <div className="p-3 rounded-xl bg-white border border-good/15 shadow-2xs">
                <span className="text-[10px] uppercase font-bold text-muted-foreground block">Catalog Year</span>
                <p className="font-bold text-navy truncate mt-0.5">{extractedResult.curriculum_year}</p>
              </div>
              <div className="p-3 rounded-xl bg-white border border-good/15 shadow-2xs">
                <span className="text-[10px] uppercase font-bold text-muted-foreground block">Total Units</span>
                <p className="font-bold text-navy mt-0.5">{extractedResult.total_units || 0} Units</p>
              </div>
              <div className="p-3 rounded-xl bg-white border border-good/15 shadow-2xs">
                <span className="text-[10px] uppercase font-bold text-muted-foreground block">Auto-Credited</span>
                <p className="font-bold text-good mt-0.5">{creditedCount} Courses</p>
              </div>
            </div>

            <p className="text-[11px] text-muted-foreground pt-1">
              Your curriculum requirements have been scanned and extracted ({subjects.length} courses). If you need to
              upload a different syllabus or evaluation sheet, click <strong>Replace Prospectus</strong>.
            </p>
          </div>
        </div>
      ) : (
        <DocumentPageSlots
          variant="prospectus"
          slots={slots}
          onChange={setSlots}
          disabled={uploading}
          onError={(msg) => setError(msg || null)}
        />
      )}

      {error && (
        <div className="p-3 rounded-xl bg-bad-bg border border-bad/20 text-xs text-bad font-medium">{error}</div>
      )}

      {/* Actions */}
      <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-3 border-t border-border">
        <Button
          type="button"
          variant="outline"
          onClick={onBack}
          disabled={proceeding || uploading}
          className="text-xs sm:text-sm font-semibold rounded-xl h-11 px-5 border-border hover:bg-muted"
        >
          ← Back to School
        </Button>

        {orderedFiles.length > 0 && !extractedResult ? (
          <Button
            type="button"
            disabled={uploading}
            onClick={handleUpload}
            className="h-11 px-6 rounded-xl bg-navy hover:bg-navy/90 text-white font-semibold text-xs sm:text-sm shadow-xs"
          >
            {uploading ? (
              <>
                <Loader2 className="size-4 animate-spin mr-2" /> Processing Document...
              </>
            ) : (
              <>
                <Sparkles className="size-4 mr-2 text-amber" /> Extract &amp; Ingest Curriculum
              </>
            )}
          </Button>
        ) : extractedResult ? (
          <Button
            type="button"
            disabled={proceeding}
            onClick={handleProceedToStep3}
            className="h-11 px-6 rounded-xl bg-navy hover:bg-navy/90 text-white font-semibold text-xs sm:text-sm shadow-xs gap-2"
          >
            {proceeding ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                <span>Loading Confirmation...</span>
              </>
            ) : (
              <span>Proceed to Step 3: Review Credits →</span>
            )}
          </Button>
        ) : null}
      </div>

      {/* Confirmation Dialog before Replacing Prospectus */}
      <AlertDialog open={showReplaceAlert} onOpenChange={setShowReplaceAlert}>
        <AlertDialogContent className="w-[92vw]! max-w-lg! sm:max-w-lg! rounded-2xl border-line bg-white shadow-2xl p-6 sm:p-7 flex flex-col gap-4 overflow-visible">
          <AlertDialogHeader className="flex flex-col text-left space-y-2">
            <div className="size-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 mb-1">
              <AlertTriangle className="size-5" />
            </div>
            <AlertDialogTitle className="text-lg font-bold text-navy">Replace Uploaded Prospectus?</AlertDialogTitle>
            <AlertDialogDescription className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Are you sure you want to replace your currently uploaded curriculum prospectus? This will clear the
              currently extracted courses, and you will need to upload a new document to re-parse your curriculum
              requirements.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter className="mt-4 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-3 border-t border-slate-100">
            <AlertDialogCancel className="h-10 sm:h-11 px-5 rounded-xl border-line text-navy hover:bg-slate-100 font-semibold text-xs sm:text-sm cursor-pointer m-0">
              Keep Current Prospectus
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmReplace}
              className="h-10 sm:h-11 px-5 rounded-xl bg-bad hover:bg-bad/90 text-white font-bold text-xs sm:text-sm shadow-md transition-all cursor-pointer m-0"
            >
              Yes, Replace Prospectus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {uploadedDoc?.file_url && (
        <ProspectusDocumentViewerDialog
          open={viewerOpen}
          onOpenChange={setViewerOpen}
          document={{
            file_url: uploadedDoc.file_url,
            file_name: uploadedDoc.file_name,
            file_type: uploadedDoc.file_type,
            uploaded_at: uploadedDoc.uploaded_at,
            status: uploadedDoc.status,
            title: "Uploaded Curriculum Prospectus",
          }}
        />
      )}
    </div>
  );
}
