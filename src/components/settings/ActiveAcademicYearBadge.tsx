"use client";

import { useEffect, useState } from "react";
import { useSocketEvent } from "@/contexts/SocketContext";
import { type AcademicTermSettings, getAcademicTermSettings } from "@/lib/api/settings";

function fallbackAcademicYear(): string {
  const now = new Date();
  const y = now.getFullYear();
  const start = now.getMonth() + 1 >= 7 ? y : y - 1;
  return `${start}-${start + 1}`;
}

export function ActiveAcademicYearBadge() {
  const [term, setTerm] = useState<AcademicTermSettings | null>(null);

  useEffect(() => {
    let active = true;
    getAcademicTermSettings()
      .then((res) => {
        if (active) setTerm(res);
      })
      .catch(() => {
        // Fallback to calendar calculation
      });
    return () => {
      active = false;
    };
  }, []);

  useSocketEvent<AcademicTermSettings>("settings:academic_term_updated", (updated) => {
    if (updated) setTerm(updated);
  });

  const label = term
    ? `AY ${term.effective_academic_year} · ${term.effective_semester}`
    : `Academic Year ${fallbackAcademicYear()}`;

  return (
    <span className="rounded-md bg-[#f1b71e]/15 px-1.5 py-0.5 text-[11px] font-medium text-[#8a6410]">{label}</span>
  );
}
