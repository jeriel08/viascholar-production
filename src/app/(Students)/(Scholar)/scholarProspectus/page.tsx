"use client";

import { useCallback, useContext, useEffect, useState } from "react";
import { PageHeader } from "@/components/PageHeader";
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
import { EditSubjectsModal } from "./components/EditSubjectsModal";
import { GradingSystemCard } from "./components/GradingSystemCard";
import { ProspectusChecklistTable } from "./components/ProspectusChecklistTable";
import { ProspectusHeader } from "./components/ProspectusHeader";
import { RequestAcademicChangeDrawer } from "./components/RequestAcademicChangeDrawer";
import { SchoolSelectionModal } from "./components/SchoolSelectionModal";
import { ShiftProspectusUploadCard } from "./components/ShiftProspectusUploadCard";
import { UploadHistoricalCcgModal } from "./components/UploadHistoricalCcgModal";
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
  const [openHistoricalCcgModal, setOpenHistoricalCcgModal] = useState(false);
  const [openEditSubjectsModal, setOpenEditSubjectsModal] = useState(false);
  const [openShiftDrawer, setOpenShiftDrawer] = useState(false);

  const fetchBaseline = useCallback(async () => {
    try {
      setLoading(true);
      const [baselineRes, changesRes, eligibilityRes] = await Promise.allSettled([
        getMyBaseline(),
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
    fetchBaseline();
  }, [fetchBaseline]);

  // Real-time socket event listeners
  useEffect(() => {
    if (!socket) return;

    const handleRefresh = () => {
      fetchBaseline();
    };

    socket.on("baseline:prospectus_processed", handleRefresh);
    socket.on("baseline:submitted_for_review", handleRefresh);
    socket.on("baseline:frozen", handleRefresh);
    socket.on("baseline:unfrozen", handleRefresh);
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
    try {
      setSubmittingReview(true);
      await submitBaselineForReview();
      await Promise.allSettled([fetchBaseline(), refreshUser()]);
    } catch (err) {
      console.error("Failed to submit for review:", err);
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleBaselineRefresh = useCallback(() => {
    void fetchBaseline();
    void refreshUser();
  }, [fetchBaseline, refreshUser]);

  const isFrozen = data?.metrics.is_baseline_frozen ?? false;
  const subjects = data?.prospectus?.subjects ?? [];
  const latestChangeRequest = changeRequests[0] ?? null;
  const hasPendingChangeRequest = changeRequests.some((r) => r.status === "PENDING_GRANTOR");
  const isShiftingPendingUpload =
    data?.academic_baseline_status === "PENDING_SHIFT_PROSPECTUS" && subjects.length === 0;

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
              hasPendingChangeRequest={hasPendingChangeRequest}
              canRequestAcademicChange={Boolean(changeEligibility?.allowed)}
              onUploadProspectus={() => setOpenProspectusModal(true)}
              onUploadHistoricalCcg={() => setOpenHistoricalCcgModal(true)}
              onEditSubjects={() => setOpenEditSubjectsModal(true)}
              onSubmitForReview={handleSubmitForReview}
              onRequestAcademicChange={() => setOpenShiftDrawer(true)}
              submittingReview={submittingReview}
            />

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
      />

      <UploadHistoricalCcgModal
        open={openHistoricalCcgModal}
        onOpenChange={setOpenHistoricalCcgModal}
        onSuccess={handleBaselineRefresh}
      />

      <EditSubjectsModal
        open={openEditSubjectsModal}
        onOpenChange={setOpenEditSubjectsModal}
        subjects={subjects}
        curriculumYear={data?.prospectus?.curriculum_year}
        courseName={data?.prospectus?.course_name}
        courseCode={data?.prospectus?.course_code}
        onSuccess={handleBaselineRefresh}
      />

      <RequestAcademicChangeDrawer
        open={openShiftDrawer}
        onOpenChange={setOpenShiftDrawer}
        currentCourse={data?.prospectus?.course_name || data?.course_of_study}
        currentSchool={data?.school_grading_system?.school_name}
        onSubmitted={handleBaselineRefresh}
      />
    </div>
  );
}
