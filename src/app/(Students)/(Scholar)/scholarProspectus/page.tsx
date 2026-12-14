"use client";

import { AlertTriangle, Info, RotateCcw } from "lucide-react";
import { useCallback, useContext, useEffect, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/contexts/AuthContext";
import { SocketContext } from "@/contexts/SocketContext";
import {
  type AcademicChangeEligibility,
  type AcademicChangeRequest,
  getAcademicChangeEligibility,
  getMyAcademicChangeRequests,
  getMyBaseline,
  type ScholarBaselineState,
  submitBaselineForReview,
} from "@/lib/api/baseline";
import { AcademicChangeStatusBanner } from "./components/AcademicChangeStatusBanner";
import { CurriculumMetricsSummary } from "./components/CurriculumMetricsSummary";
import { GradingSystemCard } from "./components/GradingSystemCard";
import { PreviewProspectusDialog } from "./components/PreviewProspectusDialog";
import { ProspectusChecklistTable } from "./components/ProspectusChecklistTable";
import { ProspectusHeader } from "./components/ProspectusHeader";
import { ProspectusHistoryDrawer } from "./components/ProspectusHistoryDrawer";
import { RequestAcademicChangeDrawer } from "./components/RequestAcademicChangeDrawer";
import { SchoolSelectionModal } from "./components/SchoolSelectionModal";
import { ShiftProspectusUploadCard } from "./components/ShiftProspectusUploadCard";
import { UploadProspectusModal } from "./components/UploadProspectusModal";

export default function ScholarProspectusPage() {
  const { socket } = useContext(SocketContext);
  const { refreshUser } = useAuth();
  const [data, setData] = useState<ScholarBaselineState | null>(null);
  const [changeRequests, setChangeRequests] = useState<AcademicChangeRequest[]>([]);
  const [changeEligibility, setChangeEligibility] = useState<AcademicChangeEligibility | null>(null);
  const [loading, setLoading] = useState(true);
  const [submittingReview, setSubmittingReview] = useState(false);

  // Modals & drawers state
  const [openSchoolModal, setOpenSchoolModal] = useState(false);
  const [openProspectusModal, setOpenProspectusModal] = useState(false);
  const [openPreviewModal, setOpenPreviewModal] = useState(false);
  const [openHistoryDrawer, setOpenHistoryDrawer] = useState(false);
  const [openShiftDrawer, setOpenShiftDrawer] = useState(false);

  const fetchBaseline = useCallback(async (forceRefresh = false) => {
    try {
      setLoading(true);
      const [baselineRes, changesRes, eligibilityRes] = await Promise.allSettled([
        getMyBaseline(forceRefresh),
        getMyAcademicChangeRequests(),
        getAcademicChangeEligibility(),
      ]);
      if (baselineRes.status === "fulfilled") {
        setData(baselineRes.value);
      } else {
        throw baselineRes.reason;
      }
      if (changesRes.status === "fulfilled") {
        setChangeRequests(changesRes.value || []);
      }
      if (eligibilityRes.status === "fulfilled") {
        setChangeEligibility(eligibilityRes.value);
      }
    } catch (err) {
      console.error("Failed to load baseline state:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBaseline(false);
  }, [fetchBaseline]);

  // Real-time socket event listeners
  useEffect(() => {
    if (!socket) return;

    const handleRefresh = () => {
      fetchBaseline(true);
    };

    socket.on("baseline:prospectus_processed", handleRefresh);
    socket.on("baseline:submitted_for_review", handleRefresh);
    socket.on("baseline:frozen", handleRefresh);
    socket.on("baseline:unfrozen", handleRefresh);
    socket.on("baseline:reupload_requested", handleRefresh);
    socket.on("baseline:school_selected", handleRefresh);
    socket.on("school_grading:verified", handleRefresh);
    socket.on("document:verified", handleRefresh);
    socket.on("document:confirmed_by_applicant", handleRefresh);
    socket.on("grade_report:submitted", handleRefresh);
    socket.on("grade_report:verified", handleRefresh);
    socket.on("enrollment:submitted_for_review", handleRefresh);
    socket.on("enrollment:approved", handleRefresh);
    socket.on("enrollment:changes_requested", handleRefresh);
    socket.on("enrollment:rejected", handleRefresh);
    socket.on("academic_change:requested", handleRefresh);
    socket.on("academic_change:reviewed", handleRefresh);

    return () => {
      socket.off("baseline:prospectus_processed", handleRefresh);
      socket.off("baseline:submitted_for_review", handleRefresh);
      socket.off("baseline:frozen", handleRefresh);
      socket.off("baseline:unfrozen", handleRefresh);
      socket.off("baseline:reupload_requested", handleRefresh);
      socket.off("baseline:school_selected", handleRefresh);
      socket.off("school_grading:verified", handleRefresh);
      socket.off("document:verified", handleRefresh);
      socket.off("document:confirmed_by_applicant", handleRefresh);
      socket.off("grade_report:submitted", handleRefresh);
      socket.off("grade_report:verified", handleRefresh);
      socket.off("enrollment:submitted_for_review", handleRefresh);
      socket.off("enrollment:approved", handleRefresh);
      socket.off("enrollment:changes_requested", handleRefresh);
      socket.off("enrollment:rejected", handleRefresh);
      socket.off("academic_change:requested", handleRefresh);
      socket.off("academic_change:reviewed", handleRefresh);
    };
  }, [socket, fetchBaseline]);

  const handleSubmitForReview = async () => {
    if (isViewingOldProgramProspectus) {
      toast.error(
        "Please upload your new program prospectus (with credited grades) before submitting for Coordinator review.",
      );
      return;
    }
    try {
      setSubmittingReview(true);
      await submitBaselineForReview();
      toast.success("New prospectus submitted for Coordinator review.");
      await Promise.allSettled([fetchBaseline(true), refreshUser()]);
    } catch (err) {
      console.error("Failed to submit for review:", err);
      toast.error(err instanceof Error ? err.message : "Failed to submit prospectus for review.");
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleBaselineRefresh = useCallback(() => {
    void fetchBaseline(true);
    void refreshUser();
  }, [fetchBaseline, refreshUser]);

  const isFrozen = data?.metrics.is_baseline_frozen ?? false;
  const subjects = data?.prospectus?.subjects ?? [];
  const latestChangeRequest = changeRequests[0] ?? null;
  const latestApprovedRequest = changeRequests.find((r) => r.status === "APPROVED") ?? null;
  const hasPendingChangeRequest = changeRequests.some((r) => r.status === "PENDING_GRANTOR");
  const isShiftingPendingUpload =
    data?.academic_baseline_status === "PENDING_SHIFT_PROSPECTUS" && subjects.length === 0;
  const shiftReviewedAtMs = latestApprovedRequest?.reviewed_at
    ? new Date(latestApprovedRequest.reviewed_at).getTime()
    : 0;
  const prospectusDocUploadedAtMs = data?.prospectus?.document?.uploaded_at
    ? new Date(data.prospectus.document.uploaded_at).getTime()
    : data?.prospectus?.updated_at
      ? new Date(data.prospectus.updated_at).getTime()
      : 0;
  const isViewingOldProgramProspectus =
    data?.academic_baseline_status === "PENDING_SHIFT_PROSPECTUS" &&
    subjects.length > 0 &&
    (!data?.prospectus?.document?.uploaded_at ||
      (shiftReviewedAtMs > 0 && prospectusDocUploadedAtMs <= shiftReviewedAtMs));
  const hasUploadedCurrentProspectus =
    Boolean(data?.prospectus?.document?.file_url) && subjects.length > 0 && !isViewingOldProgramProspectus;
  const hasZeroCreditedAdvisory =
    !isFrozen &&
    !isShiftingPendingUpload &&
    !isViewingOldProgramProspectus &&
    subjects.length > 0 &&
    (data?.metrics.credited_subjects ?? 0) === 0;

  return (
    <div className="flex min-h-full flex-col bg-[#FAF9F7]">
      <PageHeader
        title="Curriculum Prospectus"
        subtitle="Manage your degree curriculum baseline, verify completed subjects, and track retention."
      />

      <div className="flex-1 p-4 sm:p-6 md:p-8 space-y-6 max-w-7xl mx-auto w-full">
        {loading && !data ? (
          <div className="space-y-6">
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-28 w-full rounded-xl" />
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Skeleton className="h-24 w-full rounded-xl" />
              <Skeleton className="h-24 w-full rounded-xl" />
              <Skeleton className="h-24 w-full rounded-xl" />
              <Skeleton className="h-24 w-full rounded-xl" />
            </div>
            <Skeleton className="h-96 w-full rounded-xl" />
          </div>
        ) : (
          <>
            {/* Program Shift / School Transfer Request Status */}
            <AcademicChangeStatusBanner
              latestRequest={latestChangeRequest}
              baselineStatus={data?.academic_baseline_status || "PENDING_SCHOOL_SELECTION"}
              isFrozen={isFrozen}
              onUpdated={handleBaselineRefresh}
            />

            {/* 1. Action Bar & Verification Status */}
            <ProspectusHeader
              baselineStatus={data?.academic_baseline_status || "PENDING_SCHOOL_SELECTION"}
              isFrozen={isFrozen}
              totalSubjects={subjects.length}
              hasUploadedProspectus={hasUploadedCurrentProspectus}
              isViewingOldProspectus={isViewingOldProgramProspectus}
              hasPendingChangeRequest={hasPendingChangeRequest}
              canRequestAcademicChange={Boolean(changeEligibility?.allowed)}
              onUploadProspectus={() => setOpenProspectusModal(true)}
              onPreviewProspectus={() => setOpenPreviewModal(true)}
              onOpenHistory={() => setOpenHistoryDrawer(true)}
              onSubmitForReview={handleSubmitForReview}
              onRequestAcademicChange={() => setOpenShiftDrawer(true)}
              submittingReview={submittingReview}
            />

            {/* Re-upload Requested Banner */}
            {!isFrozen && data?.prospectus?.document?.status === "NEEDS_REUPLOAD" && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-rose-300 bg-rose-50/90 px-4 py-3.5 text-xs text-rose-950">
                <div className="flex items-start gap-2.5 min-w-0">
                  <RotateCcw className="size-4 text-rose-700 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="font-bold">Coordinator Requested a Prospectus Re-upload</p>
                    <p className="leading-relaxed text-rose-900">
                      {data.prospectus.document.rejection_reason ||
                        "Please upload a corrected copy of your official curriculum prospectus."}
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setOpenProspectusModal(true)}
                  className="h-8.5 shrink-0 self-start sm:self-center rounded-lg bg-rose-700 px-3.5 text-xs font-semibold text-white hover:bg-rose-800"
                >
                  Upload Corrected Prospectus
                </Button>
              </div>
            )}

            {/* Reminder: Upload prospectus with credited grades (before a new prospectus is uploaded) */}
            {!isFrozen && !isShiftingPendingUpload && !hasUploadedCurrentProspectus && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/75 px-4 py-3 text-xs text-amber-950">
                <Info className="size-4 text-amber-700 shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  <strong>Reminder:</strong> Please upload your official prospectus{" "}
                  <strong>with your credited subjects and grades included</strong> (such as your evaluated program
                  checklist) so credited subjects are automatically scanned and recorded in the system for curriculum
                  progress tracking.
                </p>
              </div>
            )}

            {/* Advisory when uploaded prospectus has 0 credited subjects */}
            {hasZeroCreditedAdvisory && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50/90 px-4 py-3 text-xs text-amber-950">
                <AlertTriangle className="size-4 text-amber-700 shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  <strong>Advisory (No Credited Subjects Detected):</strong> None of the scanned subjects on this
                  prospectus are marked as credited or passed. If you have completed or credited subjects from your
                  previous term/program, click <strong>Preview Submitted Prospectus</strong> above to review flags and
                  replace this file with your evaluated prospectus showing credited grades before submitting for review.
                </p>
              </div>
            )}

            {/* Note when scholar has not uploaded/submitted a new prospectus yet and is viewing the previous program's prospectus */}
            {isViewingOldProgramProspectus && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-indigo-200 bg-indigo-50/80 px-4 py-3 text-xs text-indigo-950">
                <AlertTriangle className="size-4 text-indigo-700 shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  <strong>Old Program Prospectus Notice:</strong> You have not submitted a new prospectus yet. The
                  curriculum checklist you are currently viewing is still the{" "}
                  <strong>
                    old prospectus from your previous program
                    {latestApprovedRequest?.current_course_of_study
                      ? ` (${latestApprovedRequest.current_course_of_study}${
                          latestApprovedRequest.current_school_name
                            ? ` · ${latestApprovedRequest.current_school_name}`
                            : ""
                        })`
                      : ""}
                  </strong>
                  . Click <strong>Upload Prospectus</strong> above to upload your new prospectus with credited grades.
                </p>
              </div>
            )}

            {/* 2. Institution Grading Scale Banner */}
            <GradingSystemCard
              schoolSystem={data?.school_grading_system}
              isFrozen={isFrozen}
              onOpenSelection={() => setOpenSchoolModal(true)}
            />

            {/* 3. Either Dedicated Shift Upload Dropzone OR New/Verified Curriculum Table */}
            {isShiftingPendingUpload ? (
              <ShiftProspectusUploadCard
                courseName={data?.course_of_study}
                schoolName={data?.school_grading_system?.school_name || latestChangeRequest?.requested_school_name}
                onSuccess={handleBaselineRefresh}
              />
            ) : (
              <>
                {data && (
                  <CurriculumMetricsSummary
                    courseName={data.prospectus?.course_name || data.course_of_study}
                    courseCode={data.prospectus?.course_code}
                    curriculumYear={data.prospectus?.curriculum_year}
                    metrics={data.metrics}
                  />
                )}

                <ProspectusChecklistTable subjects={subjects} />
              </>
            )}
          </>
        )}
      </div>

      {/* Modals */}
      <SchoolSelectionModal
        open={openSchoolModal}
        onOpenChange={setOpenSchoolModal}
        currentSchoolId={data?.school_grading_system?.school_id}
        onSuccess={handleBaselineRefresh}
      />

      <UploadProspectusModal
        open={openProspectusModal}
        onOpenChange={setOpenProspectusModal}
        onSuccess={handleBaselineRefresh}
        isReplacing={hasUploadedCurrentProspectus}
        isUnderReview={data?.academic_baseline_status === "PENDING_COORDINATOR_REVIEW"}
      />

      <PreviewProspectusDialog
        open={openPreviewModal}
        onOpenChange={setOpenPreviewModal}
        prospectus={data?.prospectus}
        metrics={data?.metrics}
        baselineStatus={data?.academic_baseline_status || "PENDING_SCHOOL_SELECTION"}
        isFrozen={isFrozen}
        onReplace={() => setOpenProspectusModal(true)}
      />

      <RequestAcademicChangeDrawer
        open={openShiftDrawer}
        onOpenChange={setOpenShiftDrawer}
        currentCourse={data?.prospectus?.course_name || data?.course_of_study}
        currentSchool={data?.school_grading_system?.school_name}
        onSubmitted={handleBaselineRefresh}
      />

      <ProspectusHistoryDrawer open={openHistoryDrawer} onOpenChange={setOpenHistoryDrawer} />
    </div>
  );
}
