/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useState } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  type GradeItem,
  retryDocumentOcr,
  type ScholarDocument,
} from "@/lib/api/documents";
import { resolveApplicantDocType, startExtractionTimer } from "@/lib/extraction-timer";
import { DocumentListItem } from "./DocumentListItem";
import {
  createDefaultPageSlots,
  getOrderedSlotFiles,
  type PageSlot,
} from "./DocumentPageSlots";
import { DocumentReviewDialog } from "./DocumentReviewDialog";
import { DocumentStatusBanner } from "./DocumentStatusBanner";
import { DocumentUploadCard } from "./DocumentUploadCard";
import { ReplaceDocumentDialog } from "./ReplaceDocumentDialog";
import {
  getDefaultDocumentType,
  isInvalidOrMismatchedDoc,
  validateChosenFiles,
} from "./wizard-helpers";

interface DocumentsStepProps {
  documents: ScholarDocument[];
  currentYearLevel?: number;
  onUpload: (files: File[], type: string) => Promise<void>;
  onReplace: (id: number, files: File[]) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
  onConfirm: (
    id: number,
    data: {
      academic_year?: string;
      general_average?: number;
      grade_items?: GradeItem[];
    },
  ) => Promise<void>;
  onBack: () => void;
  onSubmitApplication: () => void;
  onViewStatus?: () => void;
  hasConfirmed: boolean;
  isSubmitted?: boolean;
  isSubmittingApp?: boolean;
}

export function DocumentsStep({
  documents,
  currentYearLevel = 1,
  onUpload,
  onReplace,
  onDelete,
  onConfirm,
  onBack,
  onSubmitApplication,
  onViewStatus,
  hasConfirmed,
  isSubmitted = false,
  isSubmittingApp = false,
}: DocumentsStepProps) {
  const [slots, setSlots] = useState<PageSlot[]>(createDefaultPageSlots);
  const [uploading, setUploading] = useState(false);
  const [phase, setPhase] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [actingId, setActingId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ScholarDocument | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);
  const [reviewTarget, setReviewTarget] = useState<ScholarDocument | null>(
    null,
  );
  const [replaceDocTarget, setReplaceDocTarget] =
    useState<ScholarDocument | null>(null);
  const [retryingId, setRetryingId] = useState<number | null>(null);

  const targetDocType = getDefaultDocumentType(currentYearLevel);
  const mismatchedDoc = documents.find((d) =>
    isInvalidOrMismatchedDoc(d, currentYearLevel),
  );
  const hasConfirmedDoc =
    hasConfirmed ||
    documents.some(
      (d) => d.status === "STUDENT_CONFIRMED" || d.status === "VERIFIED",
    );
  const shouldShowUploadCard = documents.length === 0 && !hasConfirmedDoc;

  async function handleRetryOcr(docId: number) {
    try {
      setRetryingId(docId);
      setError("");
      const doc = documents.find((d) => d.document_id === docId);
      const docType = resolveApplicantDocType(doc?.document_type || targetDocType);
      startExtractionTimer(docType, { documentId: docId, isRetry: true });
      await retryDocumentOcr(docId);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to retry AI extraction.";
      setError(msg);
    } finally {
      setRetryingId(null);
    }
  }

  async function handleUpload() {
    const files = getOrderedSlotFiles(slots);
    if (files.length === 0) {
      setError("Please attach at least Front / Page 1 before uploading.");
      return;
    }

    const violation = validateChosenFiles(files);
    if (violation) {
      setError(violation);
      return;
    }

    setUploading(true);
    setError("");
    try {
      setPhase(
        files.length > 1
          ? "Uploading files (merging all pages into 1 PDF)..."
          : "Uploading & analyzing...",
      );
      await onUpload(files, targetDocType);
      setSlots(createDefaultPageSlots());
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to upload documents.",
      );
    } finally {
      setUploading(false);
      setPhase(null);
    }
  }

  async function handleConfirmReplace(documentId: number, files: File[]) {
    setActingId(documentId);
    setError("");
    try {
      await onReplace(documentId, files);
    } finally {
      setActingId(null);
    }
  }

  function handleRequestReplace(doc: ScholarDocument) {
    setReplaceDocTarget(doc);
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDelete(deleteTarget.document_id);
      setDeleteTarget(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete document.",
      );
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <DocumentStatusBanner
        hasConfirmedDoc={hasConfirmedDoc}
        currentYearLevel={currentYearLevel}
        mismatchedDoc={mismatchedDoc}
      />

      {shouldShowUploadCard && (
        <DocumentUploadCard
          currentYearLevel={currentYearLevel}
          slots={slots}
          onSlotsChange={setSlots}
          onError={setError}
          onUpload={handleUpload}
          uploading={uploading}
          phase={phase}
          error={error}
          hasConfirmed={hasConfirmed}
          hasDocuments={documents.length > 0}
        />
      )}

      <Card className="rounded-[18px]! border-border bg-white shadow-xs">
        <CardHeader>
          <CardTitle className="text-lg! text-navy">
            {documents.length === 1 ? "My document" : `My documents (${documents.length})`}
          </CardTitle>
          <CardDescription className="text-sm!">
            Review and confirm your uploaded document, or replace/remove it if you need to upload a different file.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {documents.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Nothing uploaded yet — your files will appear here.
            </p>
          ) : (
            documents.map((doc) => (
              <DocumentListItem
                key={doc.document_id}
                doc={doc}
                currentYearLevel={currentYearLevel}
                busy={actingId === doc.document_id}
                retrying={retryingId === doc.document_id}
                onReview={setReviewTarget}
                onRetryOcr={handleRetryOcr}
                onRequestReplace={handleRequestReplace}
                onRequestDelete={setDeleteTarget}
              />
            ))
          )}
        </CardContent>
      </Card>

      <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
        <Button
          type="button"
          variant="outline"
          className="h-11 px-5 text-sm! font-medium shadow-xs"
          onClick={onBack}
        >
          Back to Details
        </Button>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          {!isSubmitted && !hasConfirmedDoc && (
            <p className="text-xs text-muted-foreground text-center sm:text-right">
              {documents.some((d) => d.status === "PENDING")
                ? "Analyzing document with AI. Please wait..."
                : documents.some((d) => d.status === "PASSED_PRECHECK")
                  ? "Please review and confirm your extracted grades to submit."
                  : "Upload and confirm your required document to submit your application."}
            </p>
          )}
          {isSubmitted ? (
            <Button
              type="button"
              className="h-11 px-7 text-sm! font-semibold shadow-xs"
              onClick={onViewStatus ?? onBack}
            >
              View Application Status
            </Button>
          ) : (
            <Button
              type="button"
              className="h-11 px-7 text-sm! font-semibold shadow-xs"
              disabled={!hasConfirmedDoc || isSubmittingApp}
              onClick={onSubmitApplication}
            >
              {isSubmittingApp
                ? "Submitting application..."
                : "Submit Application"}
            </Button>
          )}
        </div>
      </div>

      <ReplaceDocumentDialog
        document={replaceDocTarget}
        currentYearLevel={currentYearLevel}
        onOpenChange={(open) => !open && setReplaceDocTarget(null)}
        onConfirmReplace={handleConfirmReplace}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={
          deleteTarget?.status === "PASSED_PRECHECK"
            ? "Delete pre-checked document?"
            : "Delete document?"
        }
        description={
          deleteTarget
            ? deleteTarget.status === "PASSED_PRECHECK"
              ? `${deleteTarget.document_type}${deleteTarget.file_name ? ` (${deleteTarget.file_name})` : ""} has passed AI pre-check. Deleting it will permanently discard the extracted grades. You will need to upload and extract your document again.`
              : `${deleteTarget.document_type}${deleteTarget.file_name ? ` (${deleteTarget.file_name})` : ""} will be permanently removed.`
            : "This document will be permanently removed."
        }
        confirmLabel="Delete"
        acting={deleting}
        onConfirm={handleDelete}
      />

      <DocumentReviewDialog
        document={reviewTarget}
        currentYearLevel={currentYearLevel}
        open={reviewTarget !== null}
        onOpenChange={(open) => !open && setReviewTarget(null)}
        onConfirm={async (id, data) => {
          setActingId(id);
          try {
            await onConfirm(id, data);
          } finally {
            setActingId(null);
          }
        }}
      />
    </div>
  );
}
