"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useSocketEvent } from "@/contexts/SocketContext";
import { listApplications } from "@/lib/api/applications";
import { getCoordinatorPendingBaselines } from "@/lib/api/baseline";
import { listContracts } from "@/lib/api/contracts";
import { getDisbursementsQueue, getMyScholarDisbursements } from "@/lib/api/disbursements";
import { getPendingAcademicAppeals, getPendingDocuments } from "@/lib/api/documents";
import { getCoordinatorPendingEnrollments } from "@/lib/api/enrollment";
import { listMeetings } from "@/lib/api/meetings";
import { listAcademicPrograms, listSchools } from "@/lib/api/settings";

import type { SidebarRole } from "./types";

export interface StaffBadges {
  applicants?: number;
  meetings?: number;
  scholars?: number;
  disbursements?: number | string;
  schools?: number;
  programs?: number;
}

interface BadgeSnapshot {
  applicants: number | null;
  meetings: number | null;
  scholars: number | null;
  disbursements: number | string | null;
  schools: number | null;
  programs: number | null;
}

const EMPTY_BADGES: BadgeSnapshot = {
  applicants: null,
  meetings: null,
  scholars: null,
  disbursements: null,
  schools: null,
  programs: null,
};

// Module-level cache preserves badge counts across cross-layout navigations
// (e.g. Coordinator layout <-> shared /Deadlines or /Schools layouts) so
// badges do not flash empty while background revalidation runs.
const badgeCache = new Map<string, BadgeSnapshot>();
let cachedUserId: number | null = null;

function readCachedBadges(cacheKey: string | null): BadgeSnapshot {
  if (!cacheKey) return EMPTY_BADGES;
  return badgeCache.get(cacheKey) ?? EMPTY_BADGES;
}

// Live sidebar counts. Badges stay hidden while loading (or on error) so
// the sidebar never flashes stale mock numbers — undefined means no badge.
export function useStaffBadges(opts: { includeApplicants: boolean; role?: SidebarRole }): StaffBadges {
  const { user } = useAuth();
  const userId = user?.user_id ?? null;
  const cacheKey = userId != null ? `${userId}:${opts.role ?? "none"}` : null;

  if (userId !== cachedUserId) {
    badgeCache.clear();
    cachedUserId = userId;
  }

  const [badges, setBadges] = useState<BadgeSnapshot>(() => readCachedBadges(cacheKey));

  useEffect(() => {
    setBadges(readCachedBadges(cacheKey));
  }, [cacheKey]);

  const refreshBadges = useCallback(() => {
    if (userId == null || !cacheKey) {
      return undefined;
    }

    let alive = true;
    const commit = (partial: Partial<BadgeSnapshot>) => {
      if (!alive) return;
      const merged: BadgeSnapshot = {
        ...readCachedBadges(cacheKey),
        ...partial,
      };
      badgeCache.set(cacheKey, merged);
      setBadges((prev) => ({ ...prev, ...partial }));
    };

    if (opts.includeApplicants) {
      Promise.all([
        listSchools(false).catch(() => []),
        listAcademicPrograms(false).catch(() => []),
      ])
        .then(([schoolList, programList]) => {
          const pendingSchoolsCount = schoolList.filter((s) => !s.is_active).length;
          const pendingProgramsCount = programList.filter((p) => !p.is_active).length;
          commit({
            schools: pendingSchoolsCount,
            programs: pendingProgramsCount,
          });
        })
        .catch(() => undefined);

      Promise.all([listApplications(), listContracts().catch(() => [])])
        .then(([rows, contracts]) => {
          const contractProfileIds = new Set(contracts.map((c) => c.scholar_profile_id));
          const active = rows.filter((r) => {
            const isAccepted =
              r.status === "APPROVED" || (typeof r.stage === "string" && r.stage.trim().toLowerCase() === "accepted");
            const hasContract =
              contractProfileIds.has(r.scholar_profile_id) ||
              Boolean(r.scholar_profile?.contracts && r.scholar_profile.contracts.length > 0) ||
              (r.scholar_profile?._count?.contracts ?? 0) > 0;
            return !(isAccepted && hasContract) && r.status !== "REJECTED";
          });
          commit({ applicants: active.length });
        })
        .catch(() => undefined);

      Promise.all([
        getCoordinatorPendingBaselines().catch(() => []),
        getCoordinatorPendingEnrollments().catch(() => []),
        getDisbursementsQueue().catch(() => []),
        getPendingDocuments().catch(() => []),
        getPendingAcademicAppeals().catch(() => []),
      ])
        .then(([baselines, enrollments, disbList, gradeDocs, appeals]) => {
          const pendingBaselines = baselines.filter(
            (i) => i.academic_baseline_status === "PENDING_COORDINATOR_REVIEW",
          ).length;

          let pendingEnrollments = 0;
          let pendingDisbursements = 0;
          let pendingGradeAudits = 0;
          let pendingAppeals = 0;

          const isScholarGradeDoc = (g: (typeof gradeDocs)[number]) => {
            const role = g.scholar_profile?.user?.role;
            if (role && role !== "SCHOLAR") return false;
            const type = (g.document_type || "").trim();
            const label = (g.label || "").trim();
            return (
              !/^(tor|transcript|form\s*138|form\s*137|form\s*9|sf9|report\s*card|soa|cor|statement_of_account|certificate_of_registration|prospectus|curriculum|receipt)/i.test(
                type,
              ) &&
              !/^(tor|transcript|form\s*138|form\s*137|form\s*9|sf9|report\s*card|soa|cor|statement_of_account|certificate_of_registration|prospectus|curriculum|receipt)/i.test(
                label,
              )
            );
          };

          // Academic appeals awaiting Grantor verdict
          const grantorPendingAppealsCount = Array.isArray(appeals)
            ? appeals.filter((a) => a.appeal_status === "PENDING_GRANTOR").length
            : 0;

          if (opts.role === "grantor") {
            // For Grantor: count Coordinator-endorsed enrollments awaiting authorization
            pendingEnrollments = enrollments.filter(
              (e) => e.status === "APPROVED" && (!e.disbursement || e.disbursement.status === "PENDING"),
            ).length;
            // For Grantor: count disbursements pending batch authorization
            pendingDisbursements = disbList.filter((d) => d.status === "PENDING").length;
            // For Grantor: count strictly pending second-chance appeals awaiting decision
            pendingAppeals = grantorPendingAppealsCount;

            // Grantor Scholars badge strictly reflects actionable pendings (endorsed enrollments + pending appeals).
            // Never include coordinator-only baseline reviews, and never count scholars on probation / "Needs Attention".
            commit({
              scholars: pendingEnrollments + pendingAppeals,
              disbursements: pendingDisbursements,
            });
          } else if (opts.role === "coordinator") {
            // For Coordinator: count enrollments awaiting coordinator audit
            pendingEnrollments = enrollments.filter((e) => e.status === "PENDING_REVIEW").length;
            // For Coordinator: count items ready for check issuance + ORs submitted awaiting audit
            pendingDisbursements = disbList.filter(
              (d) => d.status === "AUTHORIZED" || d.status === "RELEASED" || d.status === "OR_SUBMITTED",
            ).length;
            // For Coordinator: count CCG/grade docs awaiting review
            pendingGradeAudits = gradeDocs.filter(
              (g) =>
                isScholarGradeDoc(g) &&
                (g.status === "PENDING" || g.status === "STUDENT_CONFIRMED" || g.status === "PASSED_PRECHECK"),
            ).length;

            commit({
              scholars: pendingBaselines + pendingEnrollments + pendingGradeAudits,
              disbursements: pendingDisbursements,
            });
          } else {
            // For Admin: sum all staff action queues
            pendingEnrollments = enrollments.filter(
              (e) =>
                e.status === "PENDING_REVIEW" ||
                (e.status === "APPROVED" && (!e.disbursement || e.disbursement.status === "PENDING")),
            ).length;
            pendingDisbursements = disbList.filter(
              (d) => d.status === "PENDING" || d.status === "AUTHORIZED" || d.status === "OR_SUBMITTED",
            ).length;
            pendingGradeAudits = gradeDocs.filter(
              (g) => isScholarGradeDoc(g) && (g.status === "PENDING" || g.status === "STUDENT_CONFIRMED"),
            ).length;
            pendingAppeals = grantorPendingAppealsCount;

            commit({
              scholars: pendingBaselines + pendingEnrollments + pendingGradeAudits + pendingAppeals,
              disbursements: pendingDisbursements,
            });
          }
        })
        .catch(() => undefined);
    }

    if (opts.role === "scholar") {
      getMyScholarDisbursements()
        .then((items) => {
          const needsAction = items.some(
            (d) =>
              (d.status === "CHECK_ISSUED" || d.status === "CLAIMED" || d.status === "RELEASED") && !d.or_document_id,
          );
          commit({ disbursements: needsAction ? "!" : null });
        })
        .catch(() => undefined);
    }

    // limit: 1 keeps payloads tiny — only `total` is used.
    // Query only upcoming meetings from current time onwards
    const nowIso = new Date().toISOString();
    Promise.all([
      listMeetings({ status: "SCHEDULED", from: nowIso, limit: 1, page: 1 }),
      listMeetings({ status: "RESCHEDULED", from: nowIso, limit: 1, page: 1 }),
    ])
      .then(([scheduled, rescheduled]) => {
        commit({ meetings: scheduled.total + rescheduled.total });
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [opts.includeApplicants, opts.role, userId, cacheKey]);

  useEffect(() => {
    return refreshBadges();
  }, [refreshBadges]);

  // Real-time updates for sidebar badges
  useSocketEvent("application:submitted", refreshBadges);
  useSocketEvent("application:stage_updated", refreshBadges);
  useSocketEvent("interview:scheduled", refreshBadges);
  useSocketEvent("interview:rescheduled", refreshBadges);
  useSocketEvent("interview:cancelled", refreshBadges);
  useSocketEvent("baseline:submitted_for_review", refreshBadges);
  useSocketEvent("baseline:frozen", refreshBadges);
  useSocketEvent("baseline:unfrozen", refreshBadges);
  useSocketEvent("enrollment:submitted_for_review", refreshBadges);
  useSocketEvent("enrollment:approved", refreshBadges);
  useSocketEvent("enrollment:changes_requested", refreshBadges);
  useSocketEvent("enrollment:rejected", refreshBadges);
  useSocketEvent("disbursement:created", refreshBadges);
  useSocketEvent("disbursement:authorized", refreshBadges);
  useSocketEvent("disbursement:updated", refreshBadges);
  useSocketEvent("disbursement:or_submitted", refreshBadges);
  useSocketEvent("grade_report:submitted", refreshBadges);
  useSocketEvent("grade_report:verified", refreshBadges);
  useSocketEvent("document:confirmed_by_applicant", refreshBadges);
  useSocketEvent("document:ocr_completed", refreshBadges);
  useSocketEvent("document:verified", refreshBadges);
  useSocketEvent("document:changes_requested", refreshBadges);
  useSocketEvent("academic_appeal:submitted", refreshBadges);
  useSocketEvent("academic_appeal:reviewed", refreshBadges);
  useSocketEvent("grade_report:appealed", refreshBadges);
  useSocketEvent("grade_report:appeal_decided", refreshBadges);
  useSocketEvent("appeal:submitted", refreshBadges);
  useSocketEvent("appeal:reviewed", refreshBadges);
  useSocketEvent("grade_report:evaluated", refreshBadges);
  useSocketEvent("contract:created", refreshBadges);
  useSocketEvent("contract:signed", refreshBadges);
  useSocketEvent("school:created", refreshBadges);
  useSocketEvent("school:updated", refreshBadges);
  useSocketEvent("school:deleted", refreshBadges);
  useSocketEvent("program:created", refreshBadges);
  useSocketEvent("program:updated", refreshBadges);
  useSocketEvent("program:deleted", refreshBadges);


  return {
    applicants: badges.applicants != null && badges.applicants > 0 ? badges.applicants : undefined,
    meetings: badges.meetings != null && badges.meetings > 0 ? badges.meetings : undefined,
    scholars: badges.scholars != null && badges.scholars > 0 ? badges.scholars : undefined,
    disbursements:
      badges.disbursements != null && (typeof badges.disbursements === "string" || badges.disbursements > 0)
        ? badges.disbursements
        : undefined,
    schools: badges.schools != null && badges.schools > 0 ? badges.schools : undefined,
    programs: badges.programs != null && badges.programs > 0 ? badges.programs : undefined,
  };
}
