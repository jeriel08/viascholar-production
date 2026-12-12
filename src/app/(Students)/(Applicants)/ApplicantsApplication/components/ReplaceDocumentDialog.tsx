"use client";

import { AlertTriangle, Loader2, UploadCloud } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { ScholarDocument } from "@/lib/api/documents";
import {
  createDefaultPageSlots,
  DocumentPageSlots,
  getOrderedSlotFiles,
  type PageSlot,
} from "./DocumentPageSlots";
import { validateChosenFiles } from "./wizard-helpers";

interface ReplaceDocumentDialogProps {
  document: ScholarDocument | null;
  currentYearLevel: number;
  onOpenChange: (open: boolean) => void;
  onConfirmReplace: (documentId: number, files: File[]) => Promise<void>;
}

function ReplaceDocumentForm({
  document,
  currentYearLevel,
  onClose,
  onConfirmReplace,
}: {
  document: ScholarDocument;
  currentYearLevel: number;
  onClose: () => void;
  onConfirmReplace: (documentId: number, files: File[]) => Promise<void>;
}) {
  const [slots, setSlots] = useState<PageSlot[]>(createDefaultPageSlots);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const orderedFiles = getOrderedSlotFiles(slots);

  async function handleSubmit() {
    if (orderedFiles.length === 0) {
      setError("Please attach at least Front / Page 1 before replacing.");
      return;
    }
    const violation = validateChosenFiles(orderedFiles);
    if (violation) {
      setError(violation);
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      await onConfirmReplace(document.document_id, orderedFiles);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to replace document.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <DialogHeader className="text-left">
        <DialogTitle className="text-base sm:text-lg font-bold text-navy">
          Replace {document.document_type}
        </DialogTitle>
        <DialogDescription className="text-xs sm:text-sm">
          Upload your replacement file(s) below. Use Front / Page 1 and Back / Page 2 for separate pages, or add more
          pages if needed.
        </DialogDescription>
      </DialogHeader>

      {document.status === "PASSED_PRECHECK" && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/90 px-3.5 py-2.5 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-700" />
          <p className="leading-relaxed">
            This document has already passed AI pre-check. Replacing it will discard the current extracted grades and
            restart AI extraction with your new files.
          </p>
        </div>
      )}

      <DocumentPageSlots
        slots={slots}
        onChange={setSlots}
        currentYearLevel={currentYearLevel}
        disabled={submitting}
        onError={setError}
      />

      {error && (
        <div className="rounded-[10px] border border-destructive/30 bg-bad-bg px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed text-destructive">
          {error}
        </div>
      )}

      <DialogFooter className="gap-2 pt-1">
        <Button
          type="button"
          variant="outline"
          disabled={submitting}
          onClick={onClose}
          className="h-10 w-full sm:w-auto text-sm"
        >
          Cancel
        </Button>
        <Button
          type="button"
          disabled={submitting || orderedFiles.length === 0}
          onClick={handleSubmit}
          className="h-10 w-full sm:w-auto text-sm font-semibold"
        >
          {submitting ? <Loader2 className="size-4 animate-spin" /> : <UploadCloud className="size-4" />}
          {submitting ? "Replacing..." : "Replace Document"}
        </Button>
      </DialogFooter>
    </>
  );
}

export function ReplaceDocumentDialog({
  document,
  currentYearLevel,
  onOpenChange,
  onConfirmReplace,
}: ReplaceDocumentDialogProps) {
  return (
    <Dialog open={document !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90svh] overflow-y-auto p-5 sm:p-6">
        {document && (
          <ReplaceDocumentForm
            key={document.document_id}
            document={document}
            currentYearLevel={currentYearLevel}
            onClose={() => onOpenChange(false)}
            onConfirmReplace={onConfirmReplace}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
