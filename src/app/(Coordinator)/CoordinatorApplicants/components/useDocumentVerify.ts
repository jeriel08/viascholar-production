"use client";

import { useEffect, useMemo, useState } from "react";
import type {
  EditableGradeItem,
  ExtractedDataShape,
} from "@/app/(Students)/(Applicants)/ApplicantsApplication/components/DocumentReviewDialog/types";
import { generatePreviewPageUrls } from "@/app/(Students)/(Applicants)/ApplicantsApplication/components/DocumentReviewDialog/types";
import type { Stage } from "@/components/Coordinatorshared";
import type { CarouselApi } from "@/components/ui/carousel";
import { ApiError } from "@/lib/api";
import {
  type GradeItem,
  requestDocumentChanges,
  type ScholarDocument,
  staffVerifyDocument,
  verifyDocument,
} from "@/lib/api/documents";
import { getSettings } from "@/lib/api/settings";
import { normalizeStage } from "./applicant-helpers";
import { computeWeightedGwa, initialDocSummary, isForm138Document, toEditableGradeItems } from "./document-helpers";

export function useDocumentVerify(
  doc: ScholarDocument | null,
  open: boolean,
  onDone: (stage?: Stage) => void,
  allowBypassConfirmation = false,
) {
  const [carouselApi, setCarouselApi] = useState<CarouselApi>();
  const [currentPage, setCurrentPage] = useState(1);
  const [failedPages, setFailedPages] = useState<Record<number, boolean>>({});
  const [mobileTab, setMobileTab] = useState<"preview" | "data">("preview");

  const [academicYear, setAcademicYear] = useState("");
  const [generalAverage, setGeneralAverage] = useState("");
  const [globalThreshold, setGlobalThreshold] = useState(90);
  const [gradeItems, setGradeItems] = useState<EditableGradeItem[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [requestingChanges, setRequestingChanges] = useState(false);
  const [changeReason, setChangeReason] = useState("");

  const candidatePageUrls = useMemo(() => {
    if (!doc?.file_url) return [];
    return generatePreviewPageUrls(doc.file_url, doc.file_type);
  }, [doc?.file_url, doc?.file_type]);

  const validPageUrls = useMemo(() => {
    return candidatePageUrls.filter((_, idx) => !failedPages[idx]);
  }, [candidatePageUrls, failedPages]);

  useEffect(() => {
    if (!doc || !open) return;
    setFailedPages({});
    setCurrentPage(1);
    setMobileTab("preview");
    setFormError("");
    setRequestingChanges(false);
    setChangeReason("");
    const summary = initialDocSummary(doc);
    setAcademicYear(summary.academicYear);
    setGeneralAverage(summary.generalAverage);
    setGradeItems(toEditableGradeItems(doc));
  }, [doc, open]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    getSettings()
      .then((res) => {
        if (active && res?.grade_threshold != null && Number.isFinite(Number(res.grade_threshold))) {
          setGlobalThreshold(Number(res.grade_threshold));
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [open]);

  useEffect(() => {
    if (!carouselApi) return;
    const onSelect = () => setCurrentPage(carouselApi.selectedScrollSnap() + 1);
    carouselApi.on("select", onSelect);
    return () => {
      carouselApi.off("select", onSelect);
    };
  }, [carouselApi]);

  function handleItemChange(id: string, field: keyof EditableGradeItem, val: string | number) {
    setGradeItems((prev) => prev.map((item) => (item.id === id ? { ...item, [field]: val } : item)));
  }

  function handleAddSubject() {
    setGradeItems((prev) => [
      ...prev,
      { id: `custom-${Date.now()}-${prev.length}`, subject_code: "", subject_name: "", units: 1, grade: "" },
    ]);
  }

  function handleRemoveSubject(id: string) {
    setGradeItems((prev) => prev.filter((item) => item.id !== id));
  }

  function handleComputeAverage() {
    const extracted = (doc?.extracted_data ?? {}) as ExtractedDataShape;
    const computed = computeWeightedGwa(gradeItems, {
      isForm138: isForm138Document(doc),
      gradingLegend: extracted.grading_legend,
    });
    if (computed !== null) {
      setGeneralAverage(computed.toFixed(2));
    }
  }

  function buildPayload(): {
    academic_year?: string;
    general_average?: number;
    grade_items: GradeItem[];
    bypass_student_confirmation?: boolean;
  } {
    const parsedGa = generalAverage.trim() ? Number(generalAverage) : undefined;
    if (parsedGa !== undefined && (Number.isNaN(parsedGa) || parsedGa <= 0 || parsedGa > 100)) {
      throw new Error("General Average must be a valid number between 1.0 and 100.");
    }
    const invalid = gradeItems.find(
      (i) => i.grade === "" || Number.isNaN(Number(i.grade)) || Number(i.grade) <= 0 || Number(i.grade) > 100,
    );
    if (invalid) {
      throw new Error(`Grade for "${invalid.subject_name || "subject"}" must be a valid score between 1.0 and 100.`);
    }
    return {
      academic_year: academicYear.trim() || undefined,
      general_average: parsedGa,
      grade_items: gradeItems.map((i) => ({
        subject_code: i.subject_code.trim() || i.subject_name.trim() || "N/A",
        subject_name: i.subject_name.trim() || i.subject_code.trim() || "N/A",
        units: Number(i.units) || 1,
        grade: Number(i.grade),
      })),
      ...(allowBypassConfirmation && doc && doc.status !== "STUDENT_CONFIRMED"
        ? { bypass_student_confirmation: true }
        : {}),
    };
  }

  function validateForVerify(): boolean {
    if (!doc) return false;
    if (doc.status === "VERIFIED") {
      setFormError("This document is already verified.");
      return false;
    }
    if (doc.status !== "STUDENT_CONFIRMED" && !allowBypassConfirmation) {
      setFormError("Cannot verify: The applicant must review and confirm this document first.");
      return false;
    }
    setFormError("");
    if (allowBypassConfirmation && gradeItems.length === 0 && doc.document_type !== "CCG") {
      return true;
    }
    try {
      buildPayload();
      return true;
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Invalid grades.");
      return false;
    }
  }

  async function handleVerify() {
    if (!validateForVerify() || !doc) return;
    if (allowBypassConfirmation && gradeItems.length === 0 && doc.document_type !== "CCG") {
      setSubmitting(true);
      try {
        await staffVerifyDocument(doc.document_id, "Verified bypassed document without grade items.");
        onDone();
      } catch (err) {
        setFormError(err instanceof ApiError ? err.message : "Failed to verify document.");
      } finally {
        setSubmitting(false);
      }
      return;
    }
    let payload: ReturnType<typeof buildPayload>;
    try {
      payload = buildPayload();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Invalid grades.");
      return;
    }
    setSubmitting(true);
    try {
      const result = await verifyDocument(doc.document_id, payload);
      onDone(result.application ? normalizeStage(result.application.stage) : undefined);
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Failed to verify document.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSendRequestChanges() {
    if (!doc || changeReason.trim() === "") return;
    setFormError("");
    setSubmitting(true);
    try {
      await requestDocumentChanges(doc.document_id, changeReason.trim());
      onDone();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Failed to request changes.");
    } finally {
      setSubmitting(false);
    }
  }

  return {
    carouselApi,
    setCarouselApi,
    currentPage,
    failedPages,
    setFailedPages,
    mobileTab,
    setMobileTab,
    academicYear,
    setAcademicYear,
    generalAverage,
    setGeneralAverage,
    globalThreshold,
    gradeItems,
    submitting,
    formError,
    requestingChanges,
    setRequestingChanges,
    changeReason,
    setChangeReason,
    candidatePageUrls,
    validPageUrls,
    handleItemChange,
    handleAddSubject,
    handleRemoveSubject,
    handleComputeAverage,
    validateForVerify,
    handleVerify,
    handleSendRequestChanges,
  };
}
