"use client";

import { CheckCircle2, ExternalLink, Eye, Loader2, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import SignatureCanvas from "react-signature-canvas";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError } from "@/lib/api";
import { previewSignedContract, signContract } from "@/lib/api/contracts";
import { exportTrimmedSignatureDataUrl } from "@/lib/signature-utils";

interface SignContractFormProps {
  contractId: number;
  contractNumber?: string;
  onDone: () => void;
}

interface PendingSignature {
  signature_base64?: string;
  signature_file?: File;
}

const MAX_FILE_BYTES = 10 * 1024 * 1024;

function base64ToPdfUrl(base64: string): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: "application/pdf" });
  return URL.createObjectURL(blob);
}

export function SignContractForm({ contractId, contractNumber, onDone }: SignContractFormProps) {
  const [mode, setMode] = useState<"pad" | "upload">("pad");
  const [file, setFile] = useState<File | null>(null);
  const [fileThumbUrl, setFileThumbUrl] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [pendingSig, setPendingSig] = useState<PendingSignature | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const padRef = useRef<SignatureCanvas>(null);

  useEffect(() => {
    if (!file) {
      setFileThumbUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setFileThumbUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function closePreview() {
    if (submitting) return;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setPendingSig(null);
    setConfirmed(false);
    setPreviewError(null);
  }

  async function requestPreview(sig: PendingSignature) {
    setError(null);
    setPreviewError(null);
    setPreviewing(true);
    try {
      const res = await previewSignedContract(contractId, sig);
      const nextUrl = base64ToPdfUrl(res.preview_pdf_base64);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPendingSig(sig);
      setPreviewUrl(nextUrl);
      setConfirmed(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to generate signed contract preview.");
    } finally {
      setPreviewing(false);
    }
  }

  async function handlePreviewPad() {
    const pad = padRef.current;
    if (!pad || pad.isEmpty()) {
      setError("Please draw your signature first.");
      return;
    }
    await requestPreview({ signature_base64: exportTrimmedSignatureDataUrl(pad.getCanvas()) });
  }

  async function handlePreviewUpload() {
    if (!file) {
      setError("Please choose a PNG or JPG image of your signature.");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError("File exceeds the 10MB size limit.");
      return;
    }
    await requestPreview({ signature_file: file });
  }

  async function handleConfirmAndSign() {
    if (!pendingSig || !confirmed) return;
    setPreviewError(null);
    setSubmitting(true);
    try {
      await signContract(contractId, pendingSig);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
      setPendingSig(null);
      setConfirmed(false);
      onDone();
    } catch (err) {
      setPreviewError(err instanceof ApiError ? err.message : "Failed to sign contract. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-white p-3.5 sm:p-4">
        <div className="flex gap-2">
          <Button
            type="button"
            variant={mode === "pad" ? "default" : "outline"}
            size="sm"
            className="h-9 flex-1 text-xs!"
            disabled={previewing || submitting}
            onClick={() => {
              setMode("pad");
              setError(null);
            }}
          >
            Draw signature
          </Button>
          <Button
            type="button"
            variant={mode === "upload" ? "default" : "outline"}
            size="sm"
            className="h-9 flex-1 text-xs!"
            disabled={previewing || submitting}
            onClick={() => {
              setMode("upload");
              setError(null);
            }}
          >
            Upload file
          </Button>
        </div>

        {mode === "pad" ? (
          <>
            <SignatureCanvas
              ref={padRef}
              penColor="#0a4f42"
              minWidth={0.8}
              maxWidth={2.0}
              canvasProps={{ className: "h-44 w-full cursor-crosshair rounded-md border border-line bg-tint" }}
            />
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-10 flex-1 text-xs!"
                disabled={previewing || submitting}
                onClick={() => padRef.current?.clear()}
              >
                Clear
              </Button>
              <Button
                type="button"
                className="h-10 flex-1 gap-1.5 text-xs!"
                disabled={previewing || submitting}
                onClick={handlePreviewPad}
              >
                {previewing ? <Loader2 className="size-3.5 animate-spin" /> : <Eye className="size-3.5" />}
                {previewing ? "Generating preview…" : "Preview signed contract"}
              </Button>
            </div>
          </>
        ) : (
          <>
            <Input
              type="file"
              accept=".png,.jpg,.jpeg,image/png,image/jpeg"
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                setError(null);
              }}
              className="h-10! bg-white! text-xs!"
              aria-label="Signature image file (PNG or JPG)"
            />
            {file && fileThumbUrl && (
              <div className="flex items-center gap-3 rounded-lg border border-border bg-tint/40 p-2.5">
                {/* biome-ignore lint/performance/noImgElement: local object URL preview before upload */}
                <img
                  src={fileThumbUrl}
                  alt="Selected signature preview"
                  className="h-12 w-28 rounded border border-border bg-white object-contain p-1"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-foreground">{file.name}</p>
                  <p className="text-[11px] text-muted-foreground">Ready to preview on contract</p>
                </div>
              </div>
            )}
            <Button
              type="button"
              className="h-10 gap-1.5 text-xs!"
              disabled={previewing || submitting || !file}
              onClick={handlePreviewUpload}
            >
              {previewing ? <Loader2 className="size-3.5 animate-spin" /> : <Eye className="size-3.5" />}
              {previewing ? "Generating preview…" : "Preview signed contract"}
            </Button>
          </>
        )}

        {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">{error}</p>}
      </div>

      {/* Full Signed Contract Preview & Confirmation Modal */}
      <Dialog open={previewUrl !== null} onOpenChange={(open) => !open && closePreview()}>
        <DialogContent className="flex h-[90dvh] w-[95vw] max-w-5xl! flex-col gap-0 overflow-hidden rounded-2xl p-0">
          <DialogHeader className="shrink-0 border-b border-border bg-white px-5 py-4 pr-12">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <DialogTitle className="text-base font-bold text-navy sm:text-lg">
                  Preview Signed Agreement{contractNumber ? ` · #${contractNumber}` : ""}
                </DialogTitle>
                <DialogDescription className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
                  Review how your signature appears on the full contract. Nothing has been submitted yet.
                </DialogDescription>
              </div>
              {previewUrl && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 gap-1.5 text-xs!"
                  onClick={() => window.open(previewUrl, "_blank", "noopener")}
                >
                  <ExternalLink className="size-3.5" />
                  Open in new tab
                </Button>
              )}
            </div>
          </DialogHeader>

          <div className="min-h-0 flex-1 bg-slate-100 p-2 sm:p-4">
            {previewUrl && (
              <iframe
                src={previewUrl}
                title={`Signed Contract Preview${contractNumber ? ` ${contractNumber}` : ""}`}
                className="h-full w-full rounded-xl border border-border bg-white shadow-xs"
              />
            )}
          </div>

          <DialogFooter className="shrink-0 flex-col! gap-3 border-t border-border bg-white px-5 py-4">
            <div className="flex items-start gap-2.5">
              <Checkbox
                id={`confirm-signed-${contractId}`}
                checked={confirmed}
                disabled={submitting}
                onCheckedChange={(checked) => setConfirmed(checked === true)}
                className="mt-0.5"
              />
              <Label
                htmlFor={`confirm-signed-${contractId}`}
                className="cursor-pointer text-xs leading-relaxed font-medium text-foreground sm:text-sm"
              >
                I have reviewed the full signed agreement above and confirm that my signature and information are
                accurate.
              </Label>
            </div>

            {previewError && (
              <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
                {previewError}
              </p>
            )}

            <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                className="h-10 gap-1.5 text-xs!"
                disabled={submitting}
                onClick={closePreview}
              >
                <RotateCcw className="size-3.5" />
                Redo signature
              </Button>
              <Button
                type="button"
                className="h-10 gap-1.5 bg-emerald-600 text-xs! text-white hover:bg-emerald-700"
                disabled={!confirmed || submitting}
                onClick={handleConfirmAndSign}
              >
                {submitting ? <Loader2 className="size-3.5 animate-spin" /> : <CheckCircle2 className="size-3.5" />}
                {submitting ? "Submitting signed contract…" : "Confirm & sign contract"}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
