"use client";

import { FileText, GraduationCap, Info, Loader2, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DocumentPageSlots, getOrderedSlotFiles, type PageSlot } from "./DocumentPageSlots";
import { getRequiredDocumentInfo } from "./wizard-helpers";

interface DocumentUploadCardProps {
  currentYearLevel: number;
  slots: PageSlot[];
  onSlotsChange: (slots: PageSlot[]) => void;
  onError: (message: string) => void;
  onUpload: () => Promise<void>;
  uploading: boolean;
  phase: string | null;
  error: string;
  hasConfirmed: boolean;
  hasDocuments: boolean;
}

export function DocumentUploadCard({
  currentYearLevel,
  slots,
  onSlotsChange,
  onError,
  onUpload,
  uploading,
  phase,
  error,
  hasConfirmed,
  hasDocuments,
}: DocumentUploadCardProps) {
  const reqInfo = getRequiredDocumentInfo(currentYearLevel);
  const selectedCount = getOrderedSlotFiles(slots).length;

  return (
    <Card className="rounded-[18px]! border-border bg-white shadow-xs">
      <CardHeader className="px-4 sm:px-6">
        <CardTitle className="text-lg! text-navy">Upload your grades</CardTitle>
        <CardDescription className="text-sm!">{reqInfo.uploadPrompt}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 px-4 sm:px-6">
        {/* Requirement & Auto-Detection Specification Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 rounded-xl border border-sky-100 bg-sky-50/50 p-3.5 sm:p-4 dark:border-sky-900/40 dark:bg-sky-950/20">
          <div className="flex items-start gap-3">
            <div className="hidden sm:flex size-10 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-800 dark:bg-sky-900/60 dark:text-sky-300">
              {currentYearLevel >= 2 ? <GraduationCap className="size-5" /> : <FileText className="size-5" />}
            </div>
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-sky-900 dark:text-sky-200">
                {currentYearLevel >= 2 ? `Year ${currentYearLevel} Requirement` : "1st-Year Requirement"}
              </span>
              <p className="mt-1 text-sm font-semibold text-navy">{reqInfo.title}</p>
              <p className="mt-0.5 text-xs text-muted-foreground leading-relaxed">
                {currentYearLevel >= 2
                  ? "Only College Transcript of Records (TOR) is accepted. High school report cards cannot be accepted."
                  : "Only Senior High School Form 138 or Form 9 (SF9) is accepted. College transcripts cannot be accepted."}
              </p>
            </div>
          </div>
        </div>

        <p className="flex items-start gap-2 text-xs text-muted-foreground leading-relaxed">
          <Info className="mt-0.5 size-3.5 shrink-0 text-sky-700" />
          <span>
            The document must be issued under your registered first and last name. Uploads whose printed name does not
            match your account, or whose name cannot be read, will be rejected automatically.
          </span>
        </p>

        <DocumentPageSlots
          slots={slots}
          onChange={onSlotsChange}
          currentYearLevel={currentYearLevel}
          disabled={uploading}
          onError={onError}
        />

        {error && (
          <div className="rounded-[10px] border border-destructive/30 bg-bad-bg px-3.5 py-3 text-sm leading-relaxed text-destructive">
            {error}
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <Button
            type="button"
            className="h-11 px-5 text-sm! shadow-xs w-full sm:w-auto shrink-0"
            onClick={onUpload}
            disabled={uploading || selectedCount === 0}
          >
            {uploading ? <Loader2 className="size-4 animate-spin" /> : <UploadCloud className="size-4" />}
            {uploading ? "Uploading..." : reqInfo.uploadButtonLabel}
          </Button>
          {uploading && phase && (
            <p className="text-xs text-sky-700 dark:text-sky-400 font-medium animate-pulse">{phase}</p>
          )}
          {!uploading && !hasConfirmed && hasDocuments && (
            <p className="text-xs text-muted-foreground">Confirm a document below to unlock status tracking.</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
