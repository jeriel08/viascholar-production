"use client";

import { Check } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/components/ToastContext";
import { useAuth } from "@/contexts/AuthContext";
import { useSocketEvent } from "@/contexts/SocketContext";
import { ApiError } from "@/lib/api";
import { type Application, createApplication, finalizeApplication, getMyApplication } from "@/lib/api/applications";
import {
  confirmDocument,
  deleteDocument,
  type GradeItem,
  getMyDocuments,
  replaceDocument,
  type ScholarDocument,
  uploadDocuments,
} from "@/lib/api/documents";
import { getStaffContacts, listAcademicPrograms, listSchools } from "@/lib/api/settings";
import { endExtractionTimer, resolveApplicantDocType, startExtractionTimer } from "@/lib/extraction-timer";
import type { ApplicationFormValues } from "@/lib/validation";
import { ApplicationStep } from "./components/ApplicationStep";
import { DocumentsStep } from "./components/DocumentsStep";
import { StatusStep } from "./components/StatusStep";
import { WizardSkeleton } from "./components/WizardSkeleton";
import { getWizardSteps, resolveStep, type WizardStep } from "./components/wizard-helpers";

export default function ApplicantsApplicationPage() {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [application, setApplication] = useState<Application | null>(null);
  const [documents, setDocuments] = useState<ScholarDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [step, setStep] = useState<WizardStep>(1);
  const [direction, setDirection] = useState<"forward" | "backward">("forward");
  const initializedRef = useRef(false);

  const changeStep = useCallback((target: WizardStep) => {
    setStep((prev) => {
      if (prev !== target) {
        setDirection(target > prev ? "forward" : "backward");
      }
      return target;
    });
  }, []);

  const refreshDocuments = useCallback(async () => {
    try {
      setDocuments(await getMyDocuments());
    } catch (err) {
      if (!(err instanceof ApiError && err.status === 404)) throw err;
      setDocuments([]);
    }
  }, []);

  const fetchAll = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setLoadError("");
    }
    try {
      const [app, docs] = await Promise.all([
        getMyApplication().catch((err: unknown) => {
          if (err instanceof ApiError && err.status === 404) return null;
          throw err;
        }),
        getMyDocuments().catch((err: unknown) => {
          if (err instanceof ApiError && err.status === 404) return [];
          throw err;
        }),
      ]);
      setApplication(app);
      setDocuments(docs);
      if (!initializedRef.current || app?.status === "REJECTED" || app?.status === "APPROVED") {
        setStep(resolveStep(app, docs));
        initializedRef.current = true;
      }
    } catch (err) {
      console.error("Failed to load application:", err);
      if (!silent) {
        setLoadError(err instanceof ApiError ? err.message : "Failed to load your application.");
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, []);

  const refreshSilently = useCallback(() => {
    void fetchAll(true);
  }, [fetchAll]);

  useEffect(() => {
    void listAcademicPrograms(true).catch(() => undefined);
    void listSchools(true).catch(() => undefined);
    void getStaffContacts().catch(() => undefined);
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // Real-time lifecycle events for applicant application
  useSocketEvent("document:ocr_completed", async (payload: unknown) => {
    const ocrData = payload as { documentId?: number; documentType?: string; status?: string } | undefined;
    const docType = resolveApplicantDocType(ocrData?.documentType);
    if (ocrData?.documentId) {
      endExtractionTimer(ocrData.documentId, {
        status: ocrData.status === "NEEDS_REUPLOAD" ? "REJECTED" : "SUCCESS",
        details: ocrData as Record<string, unknown>,
      });
    }
    endExtractionTimer(docType, {
      status: ocrData?.status === "NEEDS_REUPLOAD" ? "REJECTED" : "SUCCESS",
      details: ocrData as Record<string, unknown>,
    });
    await refreshDocuments();
    showToast("AI extraction completed! Your grades are ready to review.");
  });
  useSocketEvent("document:changes_requested", refreshSilently);
  useSocketEvent("document:verified", refreshSilently);
  useSocketEvent("application:stage_updated", refreshSilently);
  useSocketEvent("interview:scheduled", refreshSilently);
  useSocketEvent("interview:rescheduled", refreshSilently);
  useSocketEvent("interview:cancelled", refreshSilently);
  useSocketEvent("interview:completed", refreshSilently);
  useSocketEvent("interview:no_show", refreshSilently);

  // Auto-poll while any document is being analyzed by AI (status === "PENDING")
  useEffect(() => {
    const hasPending = documents.some((d) => d.status === "PENDING");
    if (!hasPending) return;

    let attempts = 0;
    const interval = setInterval(async () => {
      attempts++;
      try {
        const fresh = await getMyDocuments();
        setDocuments(fresh);
        if (!fresh.some((d) => d.status === "PENDING") || attempts >= 15) {
          clearInterval(interval);
          fresh.forEach((d) => {
            if (d.status !== "PENDING") {
              const dt = resolveApplicantDocType(d.document_type);
              endExtractionTimer(d.document_id, {
                status: d.status === "NEEDS_REUPLOAD" ? "REJECTED" : "SUCCESS",
                details: { extracted_data: d.extracted_data },
              });
              endExtractionTimer(dt, {
                status: d.status === "NEEDS_REUPLOAD" ? "REJECTED" : "SUCCESS",
                details: { extracted_data: d.extracted_data },
              });
            }
          });
        }
      } catch {
        // Silently retry
      }
    }, 4000);

    return () => clearInterval(interval);
  }, [documents]);

  const currentYearLevel = useMemo(() => {
    const raw = user?.scholar_profile?.current_year_level;
    if (raw && !Number.isNaN(Number(raw))) return Number(raw);
    return 1;
  }, [user]);

  const wizardSteps = useMemo(() => getWizardSteps(currentYearLevel), [currentYearLevel]);

  const hasConfirmedDoc = useMemo(
    () => documents.some((d) => d.status === "STUDENT_CONFIRMED" || d.status === "VERIFIED"),
    [documents],
  );
  const [submittingApp, setSubmittingApp] = useState(false);

  const prefill = useMemo(() => {
    const p = user?.scholar_profile;
    return {
      scholarship_track: p?.scholarship_track ?? "",
      student_number: p?.student_number ?? "",
      student_address: p?.student_address ?? "",
      course_of_study: p?.course_of_study ?? "",
      current_year_level: p?.current_year_level ? String(p.current_year_level) : "",
      school_name: p?.school_name ?? "",
      school_address: p?.school_address ?? "",
      phone_number: p?.phone_number ?? "",
      relative_employee: p?.relative_employee ?? "",
    };
  }, [user]);

  async function wrapAction(fn: () => Promise<void>, success: string): Promise<void> {
    try {
      await fn();
      showToast(success);
    } catch (err) {
      console.error(success, err);
      throw new Error(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    }
  }

  async function handleSubmitApplication(values: ApplicationFormValues): Promise<void> {
    await wrapAction(async () => {
      const savedApp = await createApplication({
        scholarship_track: values.scholarship_track,
        student_number: values.student_number,
        student_address: values.student_address,
        course_of_study: values.course_of_study,
        current_year_level: values.current_year_level ? Number(values.current_year_level) : undefined,
        school_name: values.school_name,
        school_address: values.school_address,
        ...(values.phone_number ? { phone_number: values.phone_number } : {}),
        ...(values.relative_employee ? { relative_employee: values.relative_employee } : {}),
      });
      setApplication(savedApp);
      initializedRef.current = true;
      changeStep(2);
      // Sync user profile in background so step 1 stays prefilled on future visits.
      void refreshUser();
    }, hasConfirmedDoc ? "Details updated successfully!" : "Details saved! Next, upload your required document.");
  }

  async function handleFinalSubmit(): Promise<void> {
    setSubmittingApp(true);
    try {
      await wrapAction(async () => {
        await finalizeApplication();
        await fetchAll();
        changeStep(3);
      }, "Application submitted successfully! Your application is now under review.");
    } catch {
      // wrapAction already logs and shows toast
    } finally {
      setSubmittingApp(false);
    }
  }

  async function handleUpload(files: File[], type: string): Promise<void> {
    const docType = resolveApplicantDocType(type);
    startExtractionTimer(docType, {
      files,
      fileName: files.map((f) => f.name).join(", "),
      fileSize: files.reduce((sum, f) => sum + f.size, 0),
    });
    await wrapAction(async () => {
      const res = await uploadDocuments(files, type);
      if (res?.document_id) {
        startExtractionTimer(docType, {
          documentId: res.document_id,
          files,
          fileName: files.map((f) => f.name).join(", "),
        });
      }
      await refreshDocuments();
    }, "Documents uploaded successfully!");
  }

  async function handleReplace(id: number, files: File[]): Promise<void> {
    const targetDoc = documents.find((d) => d.document_id === id);
    const docType = resolveApplicantDocType(targetDoc?.document_type);
    startExtractionTimer(docType, {
      documentId: id,
      files,
      fileName: files.map((f) => f.name).join(", "),
      isReplace: true,
    });
    await wrapAction(async () => {
      await replaceDocument(id, files);
      await refreshDocuments();
    }, "Document updated successfully!");
  }

  async function handleDelete(id: number): Promise<void> {
    await wrapAction(async () => {
      await deleteDocument(id);
      await refreshDocuments();
    }, "Document removed.");
  }

  async function handleConfirm(
    id: number,
    data?: {
      academic_year?: string;
      general_average?: number;
      grade_items?: GradeItem[];
    },
  ): Promise<void> {
    await wrapAction(async () => {
      await confirmDocument(id, data ?? {});
      await fetchAll();
    }, "Document details confirmed successfully!");
  }

  const isRejected = application?.status === "REJECTED";
  const isFinalized = Boolean(application && application.stage !== "Draft" && hasConfirmedDoc);

  function goTo(target: WizardStep) {
    if (isRejected) return; // Locked on decision status
    if (target === 1) {
      changeStep(1);
    } else if (target === 2 && application !== null) {
      changeStep(2);
    } else if (target === 3 && isFinalized) {
      changeStep(3);
    }
  }

  if (loading) {
    return <WizardSkeleton />;
  }

  return (
    <div>
      <PageHeader
        title="Scholarship Application"
        subtitle={
          isRejected
            ? "Your application review has concluded."
            : "Complete your applicant details and document submission."
        }
      />

      <div className="flex w-full flex-col gap-5 px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
        {loadError ? (
          <div className="flex flex-col items-center gap-4 rounded-[18px]! border border-border bg-white px-6 py-14 text-center shadow-xs">
            <p className="text-base font-semibold text-navy">Could not load your application</p>
            <p className="text-sm text-muted-foreground">{loadError}</p>
            <button type="button" onClick={() => void fetchAll()} className="h-11 rounded-lg px-5 text-sm! font-medium shadow-xs">
              Try again
            </button>
          </div>
        ) : (
          <>
            <ol className="relative grid grid-cols-3 rounded-[18px]! border border-border bg-white p-3.5 sm:p-4 shadow-xs">
              {/* Connecting progress track running between center of Step 1 (16.67%) and Step 3 (83.33%) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-8 sm:top-8.5 left-[16.67%] right-[16.67%] -translate-y-1/2 h-1 overflow-hidden rounded-full bg-border/70 z-0"
              >
                <div
                  className="h-full bg-navy transition-all duration-500 ease-out"
                  style={{
                    width: isRejected || step >= 3 ? "100%" : step === 2 ? "50%" : "0%",
                  }}
                />
              </div>

              {wizardSteps.map((s) => {
                const done = isRejected ? s.step < 3 : s.step < step;
                const active = isRejected ? s.step === 3 : s.step === step;
                const unlocked =
                  !isRejected &&
                  (s.step === 1 ||
                    (s.step === 2 && application !== null) ||
                    (s.step === 3 && isFinalized));
                return (
                  <li key={s.step} className="flex w-full justify-center">
                    <button
                      type="button"
                      onClick={() => goTo(s.step)}
                      disabled={!unlocked || isRejected}
                      aria-current={active ? "step" : undefined}
                      className={`flex w-full flex-col items-center gap-1.5 rounded-lg px-0.5 sm:px-1 text-center transition-all ${
                        unlocked && !isRejected ? "cursor-pointer" : "cursor-default"
                      }`}
                    >
                      <span
                        className={`relative z-10 flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-bold transition-all duration-300 ring-[5px] ring-white shadow-xs ${
                          isRejected && s.step === 3
                            ? "bg-destructive text-white"
                            : done
                              ? "bg-navy text-white"
                              : active
                                ? "bg-amber! text-navy!"
                                : "bg-slate-100 text-muted-foreground/70 border border-border/80"
                        }`}
                      >
                        {done ? (
                          <Check className="size-4 animate-in zoom-in-50 duration-200" />
                        ) : (
                          <span className="tabular-nums">{s.step}</span>
                        )}
                      </span>
                      <span className="flex w-full flex-col items-center">
                        <span
                          className={`w-full truncate text-xs transition-colors duration-200 ${
                            isRejected && s.step === 3
                              ? "font-semibold text-destructive"
                              : active || done
                                ? "font-semibold text-navy"
                                : !unlocked
                                  ? "text-muted-foreground/60"
                                  : "text-muted-foreground"
                          }`}
                        >
                          {isRejected && s.step === 3 ? "Decision" : s.label}
                        </span>
                        <span
                          className={`hidden w-full truncate text-[0.7rem] sm:block ${
                            isRejected && s.step === 3
                              ? "text-muted-foreground"
                              : !unlocked
                                ? "text-muted-foreground/50"
                                : "text-muted-foreground"
                          }`}
                        >
                          {isRejected && s.step === 3 ? "Review concluded" : s.sub}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>

            <div
              key={step}
              className={`w-full ${direction === "forward" ? "animate-step-forward" : "animate-step-backward"}`}
            >
              {step === 1 && (
                <ApplicationStep
                  prefill={prefill}
                  hasApplication={application !== null}
                  hasConfirmedDoc={hasConfirmedDoc}
                  onSubmit={handleSubmitApplication}
                />
              )}
              {step === 2 && (
                <DocumentsStep
                  documents={documents}
                  currentYearLevel={currentYearLevel}
                  onUpload={handleUpload}
                  onReplace={handleReplace}
                  onDelete={handleDelete}
                  onConfirm={handleConfirm}
                  onBack={() => changeStep(1)}
                  onSubmitApplication={handleFinalSubmit}
                  onViewStatus={() => changeStep(3)}
                  hasConfirmed={hasConfirmedDoc}
                  isSubmitted={Boolean(application && application.stage !== "Draft")}
                  isSubmittingApp={submittingApp}
                />
              )}
              {step === 3 && (
                <StatusStep
                  application={application}
                  documents={documents}
                  scholarshipTrack={user?.scholar_profile?.scholarship_track ?? undefined}
                  currentYearLevel={currentYearLevel}
                  onBackToDocuments={() => changeStep(2)}
                />
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
