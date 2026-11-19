"use client";

import { ArrowRight, Loader2, Lock, Mail } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/contexts/AuthContext";
import { type MfaChallengeResponse, MfaRequiredError } from "@/lib/api/auth";
import { AuthShell } from "../components/AuthShell";
import { CheckboxField } from "../components/CheckboxField";
import { DASHBOARD_MAP, roleLabel } from "../components/data";
import { InputField } from "../components/InputField";
import { MfaVerificationStep } from "../components/MfaVerificationStep";
import { ModeTabs } from "../components/ModeTabs";
import { SocialBlock } from "../components/SocialBlock";
import { SuccessPanel } from "../components/SuccessPanel";

function SignInForm({ onMfaRequired }: { onMfaRequired: (challenge: MfaChallengeResponse) => void }) {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState(false);
  const [passwordError, setPasswordError] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const isEmailMissing = !email.trim();
    const isPasswordMissing = !password.trim();

    if (isEmailMissing || isPasswordMissing) {
      setEmailError(isEmailMissing);
      setPasswordError(isPasswordMissing);
      if (isEmailMissing && isPasswordMissing) {
        setError("Please enter both your email and password.");
      } else if (isEmailMissing) {
        setError("Please enter your email address.");
      } else {
        setError("Please enter your password.");
      }
      return;
    }

    setEmailError(false);
    setPasswordError(false);
    setError("");
    setLoading(true);
    try {
      const loggedInUser = await login(email, password, remember);
      const dashboardPath = getRoleTarget(loggedInUser);
      router.push(dashboardPath);
    } catch (err: unknown) {
      if (err instanceof MfaRequiredError) {
        setLoading(false);
        onMfaRequired(err.challenge);
        return;
      }
      const message = err instanceof Error ? err.message : "Login failed. Please try again.";
      setError(message);
      setEmailError(true);
      setPasswordError(true);
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="grid gap-4">
      <InputField
        id="email"
        label="Email address"
        icon={Mail}
        type="email"
        placeholder="you@email.com"
        autoComplete="email"
        value={email}
        hasError={emailError}
        onChange={(val) => {
          setEmail(val);
          if (emailError) setEmailError(false);
          if (error) setError("");
        }}
      />
      <InputField
        id="password"
        label="Password"
        icon={Lock}
        type="password"
        placeholder="Enter your password"
        autoComplete="current-password"
        value={password}
        hasError={passwordError}
        onChange={(val) => {
          setPassword(val);
          if (passwordError) setPasswordError(false);
          if (error) setError("");
        }}
        password
        showPassword={showPassword}
        onTogglePassword={() => setShowPassword((v) => !v)}
      />

      {error && <div className="rounded-lg bg-bad-bg px-3 py-2 text-sm font-medium text-bad">{error}</div>}

      <div className="flex items-center">
        <CheckboxField
          id="remember"
          checked={remember}
          onCheckedChange={(v) => setRemember(v === true)}
          label="Keep me signed in"
        />
      </div>

      <Button type="submit" disabled={loading} className="mt-1 h-11 w-full rounded-full text-[0.96rem] font-semibold">
        {loading ? (
          <>
            <Loader2 className="size-4 animate-spin" /> Signing in…
          </>
        ) : (
          <>
            Sign in <ArrowRight className="size-4" />
          </>
        )}
      </Button>

      <div className="text-center">
        <Link
          href="/forgot-password"
          className="text-[0.88rem] font-medium text-muted-foreground underline underline-offset-2 hover:text-navy transition-colors"
        >
          Forgot password?
        </Link>
      </div>
    </form>
  );
}

function getRoleTarget(
  user: { role: string; scholar_profile?: { academic_baseline_status?: string } | null } | null,
): string {
  if (!user) return "/";
  if (user.role === "SCHOLAR") {
    const status = user.scholar_profile?.academic_baseline_status;
    if (status && ["PENDING_SCHOOL_SELECTION", "PENDING_PROSPECTUS", "PENDING_HISTORICAL_CCG"].includes(status)) {
      return "/scholar-onboarding";
    }
    return "/scholardashboard";
  }
  if (user.role === "APPLICANT") {
    return "/ApplicantsApplication";
  }
  return DASHBOARD_MAP[user.role] ?? "/";
}

function SignedInPanel() {
  const { user } = useAuth();
  const role = user?.role ?? "";
  const dashboardPath = getRoleTarget(user);

  return (
    <SuccessPanel
      title="You're signed in"
      message={
        <>
          Welcome, <strong>{user?.first_name}</strong>
        </>
      }
      roleLabel={roleLabel(role)}
      continueHref={dashboardPath}
    />
  );
}

export default function LoginPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [mfaChallenge, setMfaChallenge] = useState<MfaChallengeResponse | null>(null);

  useEffect(() => {
    if (!loading && user) {
      const target = getRoleTarget(user);
      router.replace(target);
    }
  }, [user, loading, router]);

  return (
    <AuthShell mode="signin" title="Welcome back" subtitle="Sign in to your ViaScholar account.">
      {loading ? (
        <div className="grid gap-4">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-11 w-full rounded-full" />
        </div>
      ) : !user && mfaChallenge ? (
        <MfaVerificationStep
          challenge={mfaChallenge}
          purpose={mfaChallenge.mfaPurpose ?? "LOGIN"}
          onSuccess={(loggedInUser) => {
            setMfaChallenge(null);
            router.push(getRoleTarget(loggedInUser));
          }}
          onCancel={() => setMfaChallenge(null)}
        />
      ) : !user ? (
        <div className="grid gap-6">
          <ModeTabs active="signin" />
          <SignInForm onMfaRequired={setMfaChallenge} />
          <SocialBlock onMfaRequired={setMfaChallenge} />
          <div className="text-center text-[0.92rem]">
            <p className="text-muted-foreground">New to ViaScholar?</p>
            <Link
              href="/signup"
              className="mt-1 inline-block font-semibold text-navy underline underline-offset-2 hover:text-amber transition-colors"
            >
              Create an account
            </Link>
          </div>
        </div>
      ) : (
        <SignedInPanel />
      )}
    </AuthShell>
  );
}
