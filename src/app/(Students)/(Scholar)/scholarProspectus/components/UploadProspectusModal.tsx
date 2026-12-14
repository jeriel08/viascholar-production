"use client";

import { FileUp, Loader2, Sparkles } from "lucide-react";
import { useState } from "react";
import {
  createDefaultPageSlots,
  DocumentPageSlots,
  getOrderedSlotFiles,
  type PageSlot,
} from "@/components/documents/DocumentPageSlots";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { uploadProspectus } from "@/lib/api/baseline";
import { timeExtraction } from "@/lib/extraction-timer";

interface UploadProspectusModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function UploadProspectusModal({ open, onOpenChange, onSuccess }: UploadProspectusModalProps) {
  const [slots, setSlots] = useState<PageSlot[]>(() => createDefaultPageSlots());
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const orderedFiles = getOrderedSlotFiles(slots);

  const handleOpenChange = (nextOpen: boolean) => {
    if (uploading && !nextOpen) return;
    if (!nextOpen) {
      setSlots(createDefaultPageSlots());
      setError(null);
    }
    onOpenChange(nextOpen);
  };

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

      await timeExtraction("Prospectus", () => uploadProspectus(formData), {
        files: orderedFiles,
        fileName: orderedFiles.map((f) => f.name).join(", "),
      });
      onSuccess();
      setSlots(createDefaultPageSlots());
      onOpenChange(false);
    } catch (err: unknown) {
      console.error("Prospectus upload failed:", err);
      const msg = err instanceof Error ? err.message : "Failed to upload and parse prospectus file.";
      setError(msg);
    } finally {
      setUploading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="flex max-h-[90svh] w-[94vw] sm:max-w-2xl flex-col overflow-hidden rounded-2xl border-line bg-white p-0 gap-0">
        <DialogHeader className="shrink-0 border-b border-line px-5 sm:px-6 py-4 pr-12 text-left">
          <DialogTitle className="flex items-center gap-2.5 text-base sm:text-lg font-bold text-navy">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-tint text-navy">
              <FileUp className="size-5" />
            </span>
            Upload Curriculum Prospectus
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Upload your university program evaluation checklist or portal prospectus PDF. Add multiple page slots if
            using scanned photos.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-6 py-4 space-y-4">
          <DocumentPageSlots
            variant="prospectus"
            slots={slots}
            onChange={setSlots}
            disabled={uploading}
            onError={(msg) => setError(msg || null)}
          />

          <div className="p-3.5 bg-tint/50 rounded-xl text-xs space-y-1 text-muted-foreground border border-line">
            <div className="font-bold text-navy flex items-center gap-1.5 text-[11px]">
              <Sparkles className="size-3.5 text-amber" />
              Automated Curriculum &amp; Credited Grade Extraction
            </div>
            <p className="text-[11px] leading-relaxed">
              Please upload your official prospectus <strong>with your credited subjects and grades included</strong>.
              Our document parser reads course codes, units, prerequisites, and credited grades so they are recorded on
              your prospectus for accurate progress tracking.
            </p>
          </div>

          {error && (
            <p className="text-xs font-medium text-red-700 bg-red-50 p-3 rounded-xl border border-red-200">{error}</p>
          )}
        </div>

        <DialogFooter className="shrink-0 border-t border-line bg-white px-5 sm:px-6 py-3.5 gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleOpenChange(false)}
            disabled={uploading}
            className="h-10 rounded-lg border-line px-4 text-xs font-semibold text-navy hover:bg-tint"
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleUpload}
            disabled={orderedFiles.length === 0 || uploading}
            className="h-10 gap-1.5 rounded-lg bg-navy px-5 text-xs font-semibold text-white shadow-xs hover:bg-navy/90"
          >
            {uploading ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Parsing Curriculum...
              </>
            ) : (
              <>
                <FileUp className="size-4" />
                Ingest Prospectus
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
