"use client";

import { useCallback, useContext, useEffect, useRef, useState } from "react";
import type { ActiveScholar } from "@/components/Coordinatorshared";
import { SocketContext } from "@/contexts/SocketContext";
import {
  type AcademicChangeRequest,
  getCoordinatorActiveScholars,
  getCoordinatorPendingBaselines,
  listAcademicChangeRequests,
  type PendingBaselineItem,
} from "@/lib/api/baseline";
import { type DeadlineComplianceResponse, getDeadlineCompliance } from "@/lib/api/deadlines";
import { getPendingDocuments, type ScholarDocument } from "@/lib/api/documents";
import { getCoordinatorPendingEnrollments, type TermEnrollment } from "@/lib/api/enrollment";

const PROHIBITED_GRADE_DOC_REGEX =
  /^(TOR|TRANSCRIPT|FORM\s*138|FORM\s*137|FORM\s*9|SF9|REPORT\s*CARD|SOA|COR|STATEMENT_OF_ACCOUNT|CERTIFICATE_OF_REGISTRATION|OFFICIAL_RECEIPT|RECEIPT|CONSOLIDATED|PROSPECTUS|CURRICULUM|HISTORICAL)/i;

export function useCoordinatorMonitorData() {
  const { socket } = useContext(SocketContext);

  const [activeScholars, setActiveScholars] = useState<ActiveScholar[]>([]);
  const [loadingActiveScholars, setLoadingActiveScholars] = useState(true);
  const [activeScholarsError, setActiveScholarsError] = useState("");

  const [baselineItems, setBaselineItems] = useState<PendingBaselineItem[]>([]);
  const [loadingBaselines, setLoadingBaselines] = useState(true);

  const [enrollmentItems, setEnrollmentItems] = useState<TermEnrollment[]>([]);
  const [loadingEnrollments, setLoadingEnrollments] = useState(true);

  const [gradeDocs, setGradeDocs] = useState<ScholarDocument[]>([]);
  const [loadingGradeDocs, setLoadingGradeDocs] = useState(true);

  const [changeRequestItems, setChangeRequestItems] = useState<AcademicChangeRequest[]>([]);
  const [loadingChangeRequests, setLoadingChangeRequests] = useState(true);
  const [deadlineCompliance, setDeadlineCompliance] = useState<DeadlineComplianceResponse | null>(null);
  const [loadingDeadlines, setLoadingDeadlines] = useState(true);
  const deadlineTermRef = useRef<{ academic_year?: string; semester?: string }>({});

  const fetchDeadlineCompliance = useCallback(async (academicYear?: string, semester?: string) => {
    if (academicYear !== undefined || semester !== undefined) {
      deadlineTermRef.current = {
        academic_year: academicYear ?? deadlineTermRef.current.academic_year,
        semester: semester ?? deadlineTermRef.current.semester,
      };
    }
    try {
      setLoadingDeadlines(true);
      const res = await getDeadlineCompliance({
        academic_year: deadlineTermRef.current.academic_year,
        semester: deadlineTermRef.current.semester,
      });
      setDeadlineCompliance(res);
    } catch (err) {
      console.error("Failed to fetch deadline compliance:", err);
    } finally {
      setLoadingDeadlines(false);
    }
  }, []);

  const fetchActiveScholars = useCallback(async () => {
    try {
      setLoadingActiveScholars(true);
      setActiveScholarsError("");
      const data = await getCoordinatorActiveScholars();
      setActiveScholars(data || []);
    } catch (err) {
      console.error("Failed to load active scholars:", err);
      setActiveScholarsError(err instanceof Error ? err.message : "Failed to load active scholars.");
    } finally {
      setLoadingActiveScholars(false);
    }
  }, []);

  const fetchPendingBaselines = useCallback(async () => {
    try {
      setLoadingBaselines(true);
      const data = await getCoordinatorPendingBaselines();
      setBaselineItems(data || []);
    } catch (err) {
      console.error("Failed to load coordinator pending baselines:", err);
    } finally {
      setLoadingBaselines(false);
    }
  }, []);

  const fetchPendingEnrollments = useCallback(async () => {
    try {
      setLoadingEnrollments(true);
      const data = await getCoordinatorPendingEnrollments();
      setEnrollmentItems(data || []);
    } catch (err) {
      console.error("Failed to load pending enrollments:", err);
    } finally {
      setLoadingEnrollments(false);
    }
  }, []);

  const fetchPendingGradeDocs = useCallback(async () => {
    try {
      setLoadingGradeDocs(true);
      const data = await getPendingDocuments();
      const filtered = (data || []).filter((doc) => {
        // Only scholar documents should appear in this tab
        const role = doc.scholar_profile?.user?.role;
        if (role && role !== "SCHOLAR") return false;

        const docType = (doc.document_type || "").trim();
        const label = (doc.label || "").trim();
        if (PROHIBITED_GRADE_DOC_REGEX.test(docType) || PROHIBITED_GRADE_DOC_REGEX.test(label)) {
          return false;
        }
        return true;
      });
      setGradeDocs(filtered);
    } catch (err) {
      console.error("Failed to load pending grade documents:", err);
    } finally {
      setLoadingGradeDocs(false);
    }
  }, []);

  const fetchChangeRequests = useCallback(async () => {
    try {
      setLoadingChangeRequests(true);
      const data = await listAcademicChangeRequests();
      setChangeRequestItems(data || []);
    } catch (err) {
      console.error("Failed to load academic change requests:", err);
    } finally {
      setLoadingChangeRequests(false);
    }
  }, []);

  const refreshAll = useCallback(() => {
    fetchActiveScholars();
    fetchPendingBaselines();
    fetchPendingEnrollments();
    fetchPendingGradeDocs();
    fetchChangeRequests();
    fetchDeadlineCompliance();
  }, [
    fetchActiveScholars,
    fetchPendingBaselines,
    fetchPendingEnrollments,
    fetchPendingGradeDocs,
    fetchChangeRequests,
    fetchDeadlineCompliance,
  ]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    if (!socket) return;
    const handleRefresh = () => refreshAll();

    socket.on("baseline:submitted_for_review", handleRefresh);
    socket.on("baseline:prospectus_processed", handleRefresh);
    socket.on("baseline:frozen", handleRefresh);
    socket.on("baseline:unfrozen", handleRefresh);
    socket.on("school_grading:verified", handleRefresh);
    socket.on("enrollment:submitted_for_review", handleRefresh);
    socket.on("enrollment:approved", handleRefresh);
    socket.on("enrollment:changes_requested", handleRefresh);
    socket.on("application:stage_updated", handleRefresh);
    socket.on("contract:signed", handleRefresh);
    socket.on("disbursement:created", handleRefresh);
    socket.on("disbursement:updated", handleRefresh);
    socket.on("grade_report:submitted", handleRefresh);
    socket.on("grade_report:verified", handleRefresh);
    socket.on("document:confirmed_by_applicant", handleRefresh);
    socket.on("document:verified", handleRefresh);
    socket.on("document:changes_requested", handleRefresh);
    socket.on("academic_change:requested", handleRefresh);
    socket.on("academic_change:reviewed", handleRefresh);
    socket.on("deadline:updated", handleRefresh);
    socket.on("deadline:followup_sent", handleRefresh);
    socket.on("settings:academic_term_updated", handleRefresh);
    socket.on("scholar:graduation_ready", handleRefresh);
    socket.on("scholar:archived", handleRefresh);
    socket.on("scholar:restored", handleRefresh);

    return () => {
      socket.off("baseline:submitted_for_review", handleRefresh);
      socket.off("baseline:prospectus_processed", handleRefresh);
      socket.off("baseline:frozen", handleRefresh);
      socket.off("baseline:unfrozen", handleRefresh);
      socket.off("school_grading:verified", handleRefresh);
      socket.off("enrollment:submitted_for_review", handleRefresh);
      socket.off("enrollment:approved", handleRefresh);
      socket.off("enrollment:changes_requested", handleRefresh);
      socket.off("application:stage_updated", handleRefresh);
      socket.off("contract:signed", handleRefresh);
      socket.off("disbursement:created", handleRefresh);
      socket.off("disbursement:updated", handleRefresh);
      socket.off("grade_report:submitted", handleRefresh);
      socket.off("grade_report:verified", handleRefresh);
      socket.off("document:confirmed_by_applicant", handleRefresh);
      socket.off("document:verified", handleRefresh);
      socket.off("document:changes_requested", handleRefresh);
      socket.off("academic_change:requested", handleRefresh);
      socket.off("academic_change:reviewed", handleRefresh);
      socket.off("deadline:updated", handleRefresh);
      socket.off("deadline:followup_sent", handleRefresh);
      socket.off("settings:academic_term_updated", handleRefresh);
      socket.off("scholar:graduation_ready", handleRefresh);
      socket.off("scholar:archived", handleRefresh);
      socket.off("scholar:restored", handleRefresh);
    };
  }, [socket, refreshAll]);

  return {
    activeScholars,
    loadingActiveScholars,
    activeScholarsError,
    fetchActiveScholars,
    baselineItems,
    loadingBaselines,
    enrollmentItems,
    loadingEnrollments,
    gradeDocs,
    loadingGradeDocs,
    changeRequestItems,
    loadingChangeRequests,
    deadlineCompliance,
    loadingDeadlines,
    fetchDeadlineCompliance,
    refreshAll,
  };
}
