"use client";

import { ArrowLeft, FileText, ShieldCheck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { useAuth } from "@/contexts/AuthContext";

const ROLE_DASHBOARDS: Record<string, string> = {
  ADMIN: "/AdminDashboard",
  COORDINATOR: "/CoordinatorDashboard",
  GRANTOR: "/grantDashboard",
  SCHOLAR: "/scholardashboard",
  APPLICANT: "/ApplicantsApplication",
};

interface LegalPageShellProps {
  active: "privacy" | "terms";
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function LegalPageShell({ active, title, subtitle, children }: LegalPageShellProps) {
  const { user } = useAuth();
  const roleKey = user?.role?.toUpperCase() ?? "";
  const backHref = (roleKey && ROLE_DASHBOARDS[roleKey]) || "/";
  const isLoggedIn = Boolean(user && roleKey && ROLE_DASHBOARDS[roleKey]);

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF8F5] text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-4 sm:gap-6">
            <Link href={backHref} className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-lg bg-navy p-1">
                <Image
                  src="/logo_cropped_2656.png"
                  alt="ViaScholar logo"
                  width={28}
                  height={28}
                  unoptimized
                  className="size-full object-contain"
                />
              </span>
              <span className="font-serif text-lg font-semibold text-navy">ViaScholar</span>
            </Link>

            <nav aria-label="Legal navigation" className="flex items-center gap-1.5 sm:gap-2">
              <Link
                href="/privacy"
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors sm:text-sm ${
                  active === "privacy"
                    ? "bg-navy text-white"
                    : "text-muted-foreground hover:bg-muted hover:text-navy"
                }`}
              >
                <ShieldCheck className="size-3.5" />
                <span>Privacy</span>
              </Link>
              <Link
                href="/terms"
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors sm:text-sm ${
                  active === "terms"
                    ? "bg-navy text-white"
                    : "text-muted-foreground hover:bg-muted hover:text-navy"
                }`}
              >
                <FileText className="size-3.5" />
                <span>Terms</span>
              </Link>
            </nav>
          </div>

          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-white px-3 py-1.5 text-xs font-semibold text-navy shadow-2xs transition-colors hover:bg-muted/50 sm:text-sm"
          >
            <ArrowLeft className="size-3.5" />
            <span>{isLoggedIn ? "Back to Dashboard" : "Back to Home"}</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <article className="rounded-2xl border border-border bg-white p-6 shadow-xs sm:p-10">
          <header className="border-b border-border pb-6">
            <span className="inline-flex items-center rounded-full bg-amber/15 px-3 py-1 text-xs font-semibold text-navy">
              Effective Date: December 12, 2026
            </span>
            <h1 className="mt-3 font-serif text-2xl font-bold tracking-tight text-navy sm:text-3xl">{title}</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">{subtitle}</p>
          </header>

          <div className="mt-6 space-y-6 text-sm leading-relaxed text-foreground/90 sm:text-[0.95rem]">
            {children}
          </div>

          <footer className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6 text-xs text-muted-foreground">
            <div className="flex items-center gap-4">
              <Link href="/privacy" className="font-medium text-navy hover:underline">
                Privacy Policy
              </Link>
              <Link href="/terms" className="font-medium text-navy hover:underline">
                Terms of Service
              </Link>
            </div>
            <Link href={backHref} className="font-medium text-navy hover:underline">
              {isLoggedIn ? "Return to Dashboard" : "Return to Home"}
            </Link>
          </footer>
        </article>
      </main>
    </div>
  );
}
