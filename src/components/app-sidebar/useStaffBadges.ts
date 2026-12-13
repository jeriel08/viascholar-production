"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useSocketEvent } from "@/contexts/SocketContext";
import { getSidebarBadges } from "@/lib/api/users";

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

const BADGE_FRESH_MS = 30_000;

// Module-level cache preserves badge counts and freshness across cross-layout navigations
// (e.g. Coordinator layout <-> shared /Deadlines or /Schools layouts) so
// badges do not flash empty or refetch unnecessarily while switching pages.
const badgeCache = new Map<string, { snapshot: BadgeSnapshot; fetchedAt: number }>();
let cachedUserId: number | null = null;

function readCachedBadges(cacheKey: string | null): BadgeSnapshot {
  if (!cacheKey) return EMPTY_BADGES;
  return badgeCache.get(cacheKey)?.snapshot ?? EMPTY_BADGES;
}

// Live sidebar counts. Badges stay hidden while loading (or on error) so
// the sidebar never flashes stale mock numbers — undefined means no badge.
export function useStaffBadges(opts: { includeApplicants: boolean; role?: SidebarRole }): StaffBadges {
  const { user } = useAuth();
  const disabled = opts.role === "applicant";
  const userId = user?.user_id ?? null;
  const cacheKey = !disabled && userId != null ? `${userId}:${opts.role ?? "none"}` : null;

  if (userId !== cachedUserId) {
    badgeCache.clear();
    cachedUserId = userId;
  }

  const [badges, setBadges] = useState<BadgeSnapshot>(() => readCachedBadges(cacheKey));
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setBadges(readCachedBadges(cacheKey));
  }, [cacheKey]);

  const refreshBadges = useCallback(
    (force = false) => {
      if (disabled || userId == null || !cacheKey) {
        return undefined;
      }

      if (!force) {
        const cached = badgeCache.get(cacheKey);
        if (cached && Date.now() - cached.fetchedAt < BADGE_FRESH_MS) {
          return undefined;
        }
      }

      let alive = true;
      getSidebarBadges(force)
        .then((res) => {
          if (!alive || !res) return;
          const next: BadgeSnapshot = {
            applicants: opts.includeApplicants ? (res.applicants ?? null) : null,
            meetings: res.meetings ?? null,
            scholars: opts.includeApplicants ? (res.scholars ?? null) : null,
            disbursements: res.disbursements ?? null,
            schools: opts.includeApplicants ? (res.schools ?? null) : null,
            programs: opts.includeApplicants ? (res.programs ?? null) : null,
          };
          badgeCache.set(cacheKey, { snapshot: next, fetchedAt: Date.now() });
          setBadges(next);
        })
        .catch(() => undefined);

      return () => {
        alive = false;
      };
    },
    [disabled, opts.includeApplicants, userId, cacheKey],
  );

  useEffect(() => {
    return refreshBadges(false);
  }, [refreshBadges]);

  const scheduleForcedRefresh = useCallback(() => {
    if (disabled) return;
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null;
      refreshBadges(true);
    }, 300);
  }, [disabled, refreshBadges]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  // Real-time updates for sidebar badges
  useSocketEvent("application:submitted", scheduleForcedRefresh);
  useSocketEvent("application:stage_updated", scheduleForcedRefresh);
  useSocketEvent("interview:scheduled", scheduleForcedRefresh);
  useSocketEvent("interview:rescheduled", scheduleForcedRefresh);
  useSocketEvent("interview:cancelled", scheduleForcedRefresh);
  useSocketEvent("interview:completed", scheduleForcedRefresh);
  useSocketEvent("interview:no_show", scheduleForcedRefresh);
  useSocketEvent("baseline:submitted_for_review", scheduleForcedRefresh);
  useSocketEvent("baseline:frozen", scheduleForcedRefresh);
  useSocketEvent("baseline:unfrozen", scheduleForcedRefresh);
  useSocketEvent("enrollment:submitted_for_review", scheduleForcedRefresh);
  useSocketEvent("enrollment:approved", scheduleForcedRefresh);
  useSocketEvent("enrollment:changes_requested", scheduleForcedRefresh);
  useSocketEvent("enrollment:rejected", scheduleForcedRefresh);
  useSocketEvent("disbursement:created", scheduleForcedRefresh);
  useSocketEvent("disbursement:authorized", scheduleForcedRefresh);
  useSocketEvent("disbursement:updated", scheduleForcedRefresh);
  useSocketEvent("disbursement:or_submitted", scheduleForcedRefresh);
  useSocketEvent("grade_report:submitted", scheduleForcedRefresh);
  useSocketEvent("grade_report:verified", scheduleForcedRefresh);
  useSocketEvent("document:confirmed_by_applicant", scheduleForcedRefresh);
  useSocketEvent("document:ocr_completed", scheduleForcedRefresh);
  useSocketEvent("document:verified", scheduleForcedRefresh);
  useSocketEvent("document:changes_requested", scheduleForcedRefresh);
  useSocketEvent("academic_appeal:submitted", scheduleForcedRefresh);
  useSocketEvent("academic_appeal:reviewed", scheduleForcedRefresh);
  useSocketEvent("grade_report:appealed", scheduleForcedRefresh);
  useSocketEvent("grade_report:appeal_decided", scheduleForcedRefresh);
  useSocketEvent("appeal:submitted", scheduleForcedRefresh);
  useSocketEvent("appeal:reviewed", scheduleForcedRefresh);
  useSocketEvent("grade_report:evaluated", scheduleForcedRefresh);
  useSocketEvent("contract:created", scheduleForcedRefresh);
  useSocketEvent("contract:signed", scheduleForcedRefresh);
  useSocketEvent("school:created", scheduleForcedRefresh);
  useSocketEvent("school:updated", scheduleForcedRefresh);
  useSocketEvent("school:deleted", scheduleForcedRefresh);
  useSocketEvent("program:created", scheduleForcedRefresh);
  useSocketEvent("program:updated", scheduleForcedRefresh);
  useSocketEvent("program:deleted", scheduleForcedRefresh);
  useSocketEvent("scholar:graduation_ready", scheduleForcedRefresh);
  useSocketEvent("scholar:archived", scheduleForcedRefresh);
  useSocketEvent("scholar:restored", scheduleForcedRefresh);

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
