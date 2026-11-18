"use client";

import { AlertCircle, ArrowRight, BookOpen, CheckCircle2, FileUp, Loader2, Sparkles, UploadCloud, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { uploadProspectus } from "@/lib/api/baseline";
import { timeExtraction } from "@/lib/extraction-timer";

interface ShiftProspectusUploadCardProps {
  courseName?: string | null;
  schoolName?: string | null;
  onSuccess: () => void;
}

export function ShiftProspectusUploadCard({ courseName, schoolName, onSuccess }: ShiftProspectusUploadCardProps) {
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileSelect = (selected: File | null | undefined) => {
    if (!selected) return;
    setError(null);
    setFile(selected);
  };

  const handleUpload = async () => {
    if (!file || uploading) return;
    try {
      setUploading(true);
      setError(null);
      const formData = new FormData();
      formData.append("files", file);

      await timeExtraction("Prospectus", () => uploadProspectus(formData), {
        files: [file],
        fileName: file.name,
        fileSize: file.size,
      });

      toast.success("New program prospectus processed! Review the extracted courses and submit for Coordinator audit.");
      setFile(null);
      onSuccess();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to upload and parse prospectus file.";
      setError(msg);
      toast.error(msg);
    } finally {
      setUploading(false);
    }
  };

  return (
    <Card className="rounded-2xl border border-emerald-200 bg-white shadow-xs overflow-hidden">
      <CardContent className="p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200">
              <FileUp className="size-5" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-navy">Upload New Program Prospectus</h3>
              <p className="text-xs text-muted-foreground leading-relaxed max-w-2xl">
                Your program or school change to{" "}
                <strong className="text-navy">{courseName || "your new program"}</strong>
                {schoolName ? (
                  <>
                    {" "}
                    at <strong className="text-navy">{schoolName}</strong>
                  </>
                ) : null}{" "}
                has been confirmed. The previous curriculum has been cleared—upload your updated program evaluation
                sheet or prospectus PDF/image below to establish your new baseline. Enrollment and Grade submissions
                remain paused until your new prospectus is verified by the Coordinator.
              </p>
            </div>
          </div>
        </div>

        {/* Reminder: Upload prospectus with credited grades */}
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/75 px-4 py-3 text-xs text-amber-950">
          <AlertCircle className="size-4 text-amber-700 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>Important Reminder:</strong> Please upload your official prospectus or program evaluation sheet{" "}
            <strong>with your credited subjects and grades included</strong>. Our scanner will automatically detect and
            record your credited subjects and grades in the system for accurate curriculum progress tracking.
          </p>
        </div>

        {/* File Dropzone */}
        <label
          htmlFor="shift-prospectus-file-input"
          onDragOver={(e) => {
            e.preventDefault();
            if (!uploading) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (!uploading && e.dataTransfer.files?.[0]) {
              handleFileSelect(e.dataTransfer.files[0]);
            }
          }}
          className={`flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors cursor-pointer ${
            isDragging
              ? "border-navy bg-tint/60"
              : file
                ? "border-emerald-400 bg-emerald-50/40"
                : "border-line bg-[#FAF9F7] hover:border-navy/45 hover:bg-tint/30"
          }`}
        >
          <div
            className={`flex size-12 items-center justify-center rounded-full ${
              file ? "bg-emerald-100 text-emerald-700" : "bg-tint text-navy"
            }`}
          >
            {file ? <CheckCircle2 className="size-6" /> : <UploadCloud className="size-6" />}
          </div>

          {file ? (
            <div className="space-y-1">
              <p className="text-sm font-bold text-navy">{file.name}</p>
              <p className="text-xs text-muted-foreground">
                {(file.size / 1024 / 1024).toFixed(2)} MB • Ready to upload and extract curriculum subjects
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              <p className="text-sm font-semibold text-navy">
                Drag and drop your new prospectus here, or click to browse
              </p>
              <p className="text-xs text-muted-foreground">Accepted formats: PDF, JPG, PNG, or WEBP (Max 10MB)</p>
            </div>
          )}

          <input
            id="shift-prospectus-file-input"
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.webp"
            className="hidden"
            disabled={uploading}
            onChange={(e) => handleFileSelect(e.target.files?.[0])}
          />
        </label>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <BookOpen className="size-3.5 text-navy shrink-0" />
            <span>Your past term enrollment history and previously verified grades remain safely preserved.</span>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {file && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={uploading}
                onClick={() => {
                  setFile(null);
                  setError(null);
                }}
                className="h-9 gap-1 text-xs"
              >
                <X className="size-3.5" /> Clear
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              disabled={!file || uploading}
              onClick={() => void handleUpload()}
              className="h-9 gap-1.5 rounded-xl bg-[#0a4f42] hover:bg-[#083c32] px-5 text-xs font-semibold text-white"
            >
              {uploading ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" /> Processing Prospectus...
                </>
              ) : (
                <>
                  <Sparkles className="size-3.5" /> Upload &amp; Extract Prospectus
                  <ArrowRight className="size-3.5" />
                </>
              )}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
