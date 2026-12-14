"use client";

import {
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  Eye,
  FileText,
  Info,
  Plus,
  RefreshCw,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { type DragEvent, useEffect, useId, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export type DocumentPageSlotsVariant = "application" | "prospectus";

const ALLOWED_EXTENSIONS = ["jpg", "jpeg", "png", "webp", "pdf"];
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_DOCUMENT_PAGES = 10;

export function validateChosenFiles(files: File[]): string | null {
  for (const f of files) {
    const ext = f.name.split(".").pop()?.toLowerCase() ?? "";
    const mimeOk = /^(image\/(jpeg|png|webp)|application\/pdf)$/i.test(f.type);
    if (!ALLOWED_EXTENSIONS.includes(ext) && !mimeOk) {
      return `File "${f.name}" is not supported. Allowed formats: JPG, PNG, WEBP, PDF.`;
    }
    if (f.size > MAX_FILE_BYTES) {
      return `File "${f.name}" exceeds the 10MB size limit.`;
    }
  }
  return null;
}

export interface PageSlot {
  id: string;
  file: File | null;
}

let slotCounter = 2;
function nextSlotId(): string {
  slotCounter += 1;
  return `page-${Date.now()}-${slotCounter}`;
}

export function createDefaultPageSlots(): PageSlot[] {
  return [
    { id: "page-1", file: null },
    { id: "page-2", file: null },
  ];
}

export function getOrderedSlotFiles(slots: PageSlot[]): File[] {
  return slots.filter((s) => s.file !== null).map((s) => s.file as File);
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isPdfFile(file: File): boolean {
  return file.type === "application/pdf" || /\.pdf$/i.test(file.name);
}

function getSlotMeta(index: number, currentYearLevel: number, variant: DocumentPageSlotsVariant) {
  if (variant === "prospectus") {
    if (index === 0) {
      return {
        title: "Page 1",
        required: true,
        hint: "Page 1 or complete multi-page PDF",
      };
    }
    if (index === 1) {
      return {
        title: "Page 2",
        required: false,
        hint: "Page 2 (skip if single-page or combined PDF)",
      };
    }
    return {
      title: `Page ${index + 1}`,
      required: false,
      hint: "Additional prospectus page",
    };
  }

  if (index === 0) {
    return {
      title: currentYearLevel >= 2 ? "Page 1 (Front)" : "Front / Page 1",
      required: true,
      hint: "Front page or complete PDF",
    };
  }
  if (index === 1) {
    return {
      title: currentYearLevel >= 2 ? "Page 2 (Back)" : "Back / Page 2",
      required: false,
      hint: "Back page (skip if single-page or combined PDF)",
    };
  }
  return {
    title: `Page ${index + 1}`,
    required: false,
    hint: "Additional page",
  };
}

interface SlotCardProps {
  slot: PageSlot;
  index: number;
  totalSlots: number;
  filledCount: number;
  currentYearLevel: number;
  variant: DocumentPageSlotsVariant;
  disabled: boolean;
  onFilesPicked: (index: number, files: File[]) => void;
  onClearFile: (index: number) => void;
  onRemoveSlot: (index: number) => void;
  onMoveSlot: (fromIndex: number, toIndex: number) => void;
  onPreview: (slotId: string) => void;
}

function SlotCard({
  slot,
  index,
  totalSlots,
  filledCount,
  currentYearLevel,
  variant,
  disabled,
  onFilesPicked,
  onClearFile,
  onRemoveSlot,
  onMoveSlot,
  onPreview,
}: SlotCardProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const meta = getSlotMeta(index, currentYearLevel, variant);
  const file = slot.file;
  const isImage = file ? file.type.startsWith("image/") : false;

  useEffect(() => {
    if (!file?.type.startsWith("image/")) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file]);

  function handleInputChange(files: FileList | null) {
    if (!files || files.length === 0) return;
    onFilesPicked(index, Array.from(files));
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }

  function handleDragEnter(e: DragEvent<HTMLButtonElement>) {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) setIsDragOver(true);
  }

  function handleDragLeave(e: DragEvent<HTMLButtonElement>) {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  }

  function handleDragOver(e: DragEvent<HTMLButtonElement>) {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) setIsDragOver(true);
  }

  function handleDrop(e: DragEvent<HTMLButtonElement>) {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (disabled) return;
    const dropped = Array.from(e.dataTransfer.files || []);
    if (dropped.length > 0) {
      onFilesPicked(index, dropped);
    }
  }

  const canMoveEarlier = index > 0;
  const canMoveLater = index < totalSlots - 1;

  return (
    <div className="flex flex-col rounded-xl border border-border bg-white p-3 sm:p-3.5 shadow-2xs">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <label htmlFor={inputId} className="truncate text-xs sm:text-sm font-semibold text-navy">
            {meta.title}
          </label>
          {meta.required ? (
            <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
              Required
            </span>
          ) : (
            <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
              Optional
            </span>
          )}
        </div>

        {index >= 2 && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => onRemoveSlot(index)}
            aria-label={`Remove ${meta.title} slot`}
            className="inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
          >
            <Trash2 className="size-3.5" />
            <span>Remove</span>
          </button>
        )}
      </div>

      <input
        id={inputId}
        ref={inputRef}
        type="file"
        multiple
        accept=".jpg,.jpeg,.png,.webp,.pdf"
        disabled={disabled}
        onChange={(e) => handleInputChange(e.target.files)}
        className="hidden"
      />

      {file ? (
        <div className="flex flex-1 flex-col justify-between gap-2.5 rounded-lg border border-border/80 bg-muted/30 p-2.5 sm:p-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => onPreview(slot.id)}
              aria-label={`Preview ${meta.title}`}
              className="group relative shrink-0 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy/30 cursor-pointer"
            >
              {isImage && previewUrl ? (
                // biome-ignore lint/performance/noImgElement: local File object URL preview cannot use next/image
                <img
                  src={previewUrl}
                  alt={`${meta.title} preview`}
                  className="size-12 sm:size-14 rounded-lg border border-border object-cover bg-white transition-opacity group-hover:opacity-85"
                />
              ) : (
                <div className="flex size-12 sm:size-14 flex-col items-center justify-center rounded-lg border border-sky-200 bg-sky-50 text-sky-800 transition-colors group-hover:bg-sky-100">
                  <FileText className="size-5" />
                  <span className="mt-0.5 text-[9px] font-bold uppercase tracking-wider">PDF</span>
                </div>
              )}
            </button>

            <div className="min-w-0 flex-1">
              <p className="truncate text-xs sm:text-sm font-medium text-navy" title={file.name}>
                {file.name}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">{formatBytes(file.size)}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2">
            {filledCount > 1 ? (
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={disabled || !canMoveEarlier}
                  onClick={() => onMoveSlot(index, index - 1)}
                  aria-label={`Move ${meta.title} earlier`}
                  className="h-7 px-2 text-[11px] text-muted-foreground hover:text-navy"
                >
                  <ArrowLeft className="size-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={disabled || !canMoveLater}
                  onClick={() => onMoveSlot(index, index + 1)}
                  aria-label={`Move ${meta.title} later`}
                  className="h-7 px-2 text-[11px] text-muted-foreground hover:text-navy"
                >
                  <ArrowRight className="size-3.5" />
                </Button>
              </div>
            ) : (
              <span className="text-[11px] text-muted-foreground">Ready</span>
            )}

            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onPreview(slot.id)}
                className="h-7 px-2.5 text-[11px] font-medium"
              >
                <Eye className="size-3" />
                Preview
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={disabled}
                onClick={() => inputRef.current?.click()}
                className="h-7 px-2.5 text-[11px] font-medium"
              >
                <RefreshCw className="size-3" />
                Change
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={disabled}
                onClick={() => onClearFile(index)}
                aria-label={`Clear ${meta.title}`}
                className="h-7 px-2 text-[11px] text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              >
                <X className="size-3.5" />
                <span className="sr-only sm:not-sr-only">Clear</span>
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled}
          onDragEnter={handleDragEnter}
          onDragLeave={handleDragLeave}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
          className={`flex min-h-32 w-full flex-1 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-3 py-4 text-center transition-colors focus:outline-none focus:ring-2 focus:ring-navy/30 disabled:cursor-not-allowed disabled:opacity-50 ${
            isDragOver
              ? "border-navy bg-sky-50/60"
              : "border-border bg-muted/20 hover:border-navy/40 hover:bg-muted/40"
          }`}
        >
          <div className="mb-2 flex size-9 items-center justify-center rounded-full bg-sky-100/80 text-sky-800">
            <UploadCloud className="size-4" />
          </div>
          <p className="text-xs font-semibold text-navy">Tap to choose or drag &amp; drop</p>
          <p className="mt-1 text-[11px] text-muted-foreground leading-snug">{meta.hint}</p>
          <p className="mt-1 text-[10px] text-muted-foreground/80">JPG, PNG, WEBP, or PDF (max 10 MB)</p>
        </button>
      )}
    </div>
  );
}

interface FilledSlotEntry {
  slot: PageSlot;
  index: number;
  file: File;
}

function FilePreviewDialog({
  entry,
  filledEntries,
  currentYearLevel,
  variant,
  onSelectSlot,
  onClose,
}: {
  entry: FilledSlotEntry | null;
  filledEntries: FilledSlotEntry[];
  currentYearLevel: number;
  variant: DocumentPageSlotsVariant;
  onSelectSlot: (slotId: string) => void;
  onClose: () => void;
}) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const file = entry?.file ?? null;

  useEffect(() => {
    if (!file) {
      setObjectUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setObjectUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file]);

  const activePosition = entry
    ? filledEntries.findIndex((item) => item.slot.id === entry.slot.id)
    : -1;
  const meta = entry ? getSlotMeta(entry.index, currentYearLevel, variant) : null;
  const isPdf = file ? isPdfFile(file) : false;

  return (
    <Dialog open={entry !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[90svh] flex-col gap-3 overflow-hidden p-4 sm:max-w-3xl sm:p-6">
        {entry && file && meta && (
          <>
            <DialogHeader className="min-w-0 pr-8 text-left">
              <DialogTitle className="truncate text-base sm:text-lg font-bold text-navy">
                {meta.title} Preview
              </DialogTitle>
              <DialogDescription className="truncate text-xs">
                {file.name} · {formatBytes(file.size)}
              </DialogDescription>
            </DialogHeader>

            {objectUrl &&
              (isPdf ? (
                <iframe
                  src={objectUrl}
                  title={`${meta.title} PDF preview`}
                  className="h-[58svh] sm:h-[62svh] w-full rounded-lg border border-border bg-white"
                />
              ) : (
                <div className="flex flex-1 items-center justify-center overflow-auto rounded-lg border border-border bg-muted/20 p-2">
                  {/* biome-ignore lint/performance/noImgElement: local File object URL preview cannot use next/image */}
                  <img
                    src={objectUrl}
                    alt={`${meta.title} full preview`}
                    className="max-h-[58svh] sm:max-h-[62svh] w-auto max-w-full rounded object-contain"
                  />
                </div>
              ))}

            <DialogFooter className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
              {filledEntries.length > 1 && activePosition >= 0 ? (
                <div className="flex items-center justify-between gap-2 sm:justify-start">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={activePosition === 0}
                    onClick={() => onSelectSlot(filledEntries[activePosition - 1].slot.id)}
                    className="h-9 px-3 text-xs"
                  >
                    <ArrowLeft className="size-3.5" />
                    Prev
                  </Button>
                  <span className="text-xs font-medium text-muted-foreground tabular-nums">
                    {activePosition + 1} of {filledEntries.length}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={activePosition >= filledEntries.length - 1}
                    onClick={() => onSelectSlot(filledEntries[activePosition + 1].slot.id)}
                    className="h-9 px-3 text-xs"
                  >
                    Next
                    <ArrowRight className="size-3.5" />
                  </Button>
                </div>
              ) : (
                <div />
              )}

              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
                {isPdf && objectUrl && (
                  <Button asChild variant="outline" className="h-9 w-full sm:w-auto text-xs">
                    <a href={objectUrl} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="size-3.5" />
                      Open PDF in new tab
                    </a>
                  </Button>
                )}
                <Button type="button" onClick={onClose} className="h-9 w-full sm:w-auto text-xs font-semibold">
                  Close
                </Button>
              </div>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

interface DocumentPageSlotsProps {
  slots: PageSlot[];
  onChange: (nextSlots: PageSlot[]) => void;
  currentYearLevel?: number;
  variant?: DocumentPageSlotsVariant;
  disabled?: boolean;
  onError: (message: string) => void;
}

export function DocumentPageSlots({
  slots,
  onChange,
  currentYearLevel = 1,
  variant = "application",
  disabled = false,
  onError,
}: DocumentPageSlotsProps) {
  const [previewSlotId, setPreviewSlotId] = useState<string | null>(null);
  const orderedFiles = useMemo(() => getOrderedSlotFiles(slots), [slots]);
  const filledEntries = useMemo<FilledSlotEntry[]>(
    () =>
      slots.flatMap((slot, index) =>
        slot.file ? [{ slot, index, file: slot.file }] : [],
      ),
    [slots],
  );
  const activePreviewEntry = useMemo(
    () => filledEntries.find((entry) => entry.slot.id === previewSlotId) ?? null,
    [filledEntries, previewSlotId],
  );

  function handleFilesPicked(targetIndex: number, incoming: File[]) {
    const violation = validateChosenFiles(incoming);
    if (violation) {
      onError(violation);
      return;
    }

    if (targetIndex + incoming.length > MAX_DOCUMENT_PAGES) {
      onError(`You can attach up to ${MAX_DOCUMENT_PAGES} pages per document.`);
      return;
    }

    onError("");

    const next = [...slots];
    while (next.length < targetIndex + incoming.length) {
      next.push({ id: nextSlotId(), file: null });
    }

    for (let i = 0; i < incoming.length; i += 1) {
      const idx = targetIndex + i;
      next[idx] = { ...next[idx], file: incoming[i] };
    }

    onChange(next);
  }

  function handleClearFile(index: number) {
    onError("");
    const next = slots.map((slot, i) => (i === index ? { ...slot, file: null } : slot));
    onChange(next);
  }

  function handleRemoveSlot(index: number) {
    if (index < 2) return;
    onError("");
    onChange(slots.filter((_, i) => i !== index));
  }

  function handleMoveSlot(fromIndex: number, toIndex: number) {
    if (toIndex < 0 || toIndex >= slots.length) return;
    onError("");
    const next = [...slots];
    const fromFile = next[fromIndex].file;
    const toFile = next[toIndex].file;
    next[fromIndex] = { ...next[fromIndex], file: toFile };
    next[toIndex] = { ...next[toIndex], file: fromFile };
    onChange(next);
  }

  function handleAddPage() {
    if (slots.length >= MAX_DOCUMENT_PAGES) return;
    onError("");
    onChange([...slots, { id: nextSlotId(), file: null }]);
  }

  const singleFile = orderedFiles.length === 1 ? orderedFiles[0] : null;
  const singleIsPdf = singleFile ? isPdfFile(singleFile) : false;

  const singlePdfBanner =
    variant === "prospectus"
      ? "PDF attached. If this file already contains all pages of your curriculum prospectus, you can upload right away — otherwise attach extra pages in Page 2 or click Add Page."
      : "PDF attached. If this file already contains all pages, you can upload right away — otherwise add extra pages in Page 2 (Back).";

  const singleImageBanner =
    variant === "prospectus"
      ? "Only 1 image attached. If your prospectus spans multiple pages (e.g. CamScanner scans for 1st–4th Year), attach the remaining pages in Page 2 or click Add Page so all courses can be read."
      : "Only 1 image attached. If your document has a back page or additional pages, attach them in Back / Page 2 so all your grades can be read.";

  const multiPageBanner =
    variant === "prospectus"
      ? `${orderedFiles.length} pages ready · Will be merged in order into a single multi-page PDF for scanning & review.`
      : `${orderedFiles.length} pages ready · Will be merged in order into a single multi-page PDF.`;

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
        {slots.map((slot, index) => (
          <SlotCard
            key={slot.id}
            slot={slot}
            index={index}
            totalSlots={slots.length}
            filledCount={orderedFiles.length}
            currentYearLevel={currentYearLevel}
            variant={variant}
            disabled={disabled}
            onFilesPicked={handleFilesPicked}
            onClearFile={handleClearFile}
            onRemoveSlot={handleRemoveSlot}
            onMoveSlot={handleMoveSlot}
            onPreview={setPreviewSlotId}
          />
        ))}
      </div>

      {slots.length < MAX_DOCUMENT_PAGES && (
        <div className="flex flex-col items-stretch sm:flex-row sm:items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={handleAddPage}
            className="h-9 w-full sm:w-auto text-xs font-medium"
          >
            <Plus className="size-3.5" />
            Add Page {slots.length + 1}
          </Button>
          <span className="text-center sm:text-left text-[11px] text-muted-foreground">
            For 3 or more pages (up to {MAX_DOCUMENT_PAGES} pages)
          </span>
        </div>
      )}

      {orderedFiles.length === 1 && singleFile && (
        <div
          className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed ${
            singleIsPdf
              ? "border-sky-200/80 bg-sky-50/50 text-sky-900"
              : "border-amber-200 bg-amber-50/80 text-amber-900"
          }`}
        >
          <Info className="mt-0.5 size-3.5 shrink-0" />
          <span>{singleIsPdf ? singlePdfBanner : singleImageBanner}</span>
        </div>
      )}

      {orderedFiles.length >= 2 && (
        <p className="text-xs font-semibold text-navy">{multiPageBanner}</p>
      )}

      <FilePreviewDialog
        entry={activePreviewEntry}
        filledEntries={filledEntries}
        currentYearLevel={currentYearLevel}
        variant={variant}
        onSelectSlot={setPreviewSlotId}
        onClose={() => setPreviewSlotId(null)}
      />
    </div>
  );
}
