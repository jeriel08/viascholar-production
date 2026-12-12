"use client";

import { cn } from "cn";
import { ArrowRight, Loader2, Lock, Mail, Phone, User } from "lucide-react";
import Link from "next/link";
import { type ClipboardEvent, type FormEvent, type KeyboardEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/contexts/AuthContext";
import { type MfaChallengeResponse, MfaRequiredError } from "@/lib/api/auth";
import { formatPhilippinePhoneNumber, GENDER_OPTIONS, SUFFIX_OPTIONS, signUpSchema } from "@/lib/validation";
import { AuthShell } from "../components/AuthShell";
import { CheckboxField } from "../components/CheckboxField";
import { InputField } from "../components/InputField";
import { MfaVerificationStep } from "../components/MfaVerificationStep";
import { ModeTabs } from "../components/ModeTabs";
import { PasswordChecklist } from "../components/PasswordChecklist";
import { SocialBlock } from "../components/SocialBlock";
import { SuccessPanel } from "../components/SuccessPanel";

function SignUpForm({ onMfaRequired }: { onMfaRequired: (challenge: MfaChallengeResponse) => void }) {
  const { register } = useAuth();
  const [firstName, setFirstName] = useState("");
  const [middleName, setMiddleName] = useState("");
  const [lastName, setLastName] = useState("");
  const [suffix, setSuffix] = useState("");
  const [gender, setGender] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [pasteBlocked, setPasteBlocked] = useState(false);
  const [agree, setAgree] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const clearError = (field: string) => {
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (error) setError("");
  };

  const handleFirstNameChange = (val: string) => {
    // Strip numerical and special characters
    const clean = val.replace(/[^a-zA-ZÀ-ÿñÑ\s]/g, "");
    setFirstName(clean);
    clearError("firstName");
  };

  const handleMiddleNameChange = (val: string) => {
    const clean = val.replace(/[^a-zA-ZÀ-ÿñÑ\s.\-']/g, "");
    setMiddleName(clean);
    clearError("middleName");
  };

  const handleLastNameChange = (val: string) => {
    // Strip numerical and special characters
    const clean = val.replace(/[^a-zA-ZÀ-ÿñÑ\s]/g, "");
    setLastName(clean);
    clearError("lastName");
  };

  const handleNameKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // Block numbers and special characters from key press
    if (e.key.length === 1 && !/^[a-zA-ZÀ-ÿñÑ\s]$/.test(e.key)) {
      e.preventDefault();
    }
  };

  const handleMiddleNameKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key.length === 1 && !/^[a-zA-ZÀ-ÿñÑ\s.\-']$/.test(e.key)) {
      e.preventDefault();
    }
  };

  const handlePhoneChange = (val: string) => {
    const formatted = formatPhilippinePhoneNumber(val);
    setPhone(formatted);
    clearError("phone");
  };

  const handleConfirmPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    setPasteBlocked(true);
    setTimeout(() => setPasteBlocked(false), 4000);
  };

  const hasConfirm = confirm.length > 0;
  const isConfirmMatch = hasConfirm && password.length > 0 && confirm === password;
  const isConfirmMismatch = hasConfirm && confirm !== password;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const parseResult = signUpSchema.safeParse({
      firstName,
      middleName,
      lastName,
      suffix,
      gender,
      email,
      phone,
      password,
      confirm,
      agree,
    });

    if (!parseResult.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parseResult.error.issues) {
        const fieldName = issue.path[0]?.toString() || "form";
        if (!fieldErrors[fieldName]) {
          fieldErrors[fieldName] = issue.message;
        }
      }
      setErrors(fieldErrors);
      setError(parseResult.error.issues[0]?.message || "Please fix the errors below.");
      return;
    }

    setErrors({});
    setError("");
    setLoading(true);

    try {
      await register({
        email: parseResult.data.email,
        password: parseResult.data.password,
        first_name: parseResult.data.firstName,
        ...(parseResult.data.middleName ? { middle_name: parseResult.data.middleName } : {}),
        last_name: parseResult.data.lastName,
        ...(parseResult.data.suffix ? { suffix: parseResult.data.suffix } : {}),
        gender: parseResult.data.gender,
        phone_number: parseResult.data.phone,
      });
    } catch (err: unknown) {
      if (err instanceof MfaRequiredError) {
        setLoading(false);
        onMfaRequired(err.challenge);
        return;
      }
      const message = err instanceof Error ? err.message : "Registration failed. Please try again.";
      setError(message);
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="grid gap-4">
      <InputField
        id="firstName"
        label="First name"
        icon={User}
        placeholder="Juan"
        autoComplete="given-name"
        value={firstName}
        hasError={!!errors.firstName}
        errorText={errors.firstName}
        onKeyDown={handleNameKeyDown}
        onChange={handleFirstNameChange}
      />
      <InputField
        id="middleName"
        label="Middle name (Optional)"
        icon={User}
        placeholder="Reyes"
        autoComplete="additional-name"
        value={middleName}
        hasError={!!errors.middleName}
        errorText={errors.middleName}
        onKeyDown={handleMiddleNameKeyDown}
        onChange={handleMiddleNameChange}
      />
      <InputField
        id="lastName"
        label="Last name"
        icon={User}
        placeholder="Dela Cruz"
        autoComplete="family-name"
        value={lastName}
        hasError={!!errors.lastName}
        errorText={errors.lastName}
        onKeyDown={handleNameKeyDown}
        onChange={handleLastNameChange}
      />
      <div className="grid gap-1.5">
        <Label htmlFor="signup-suffix" className="text-[0.94rem] font-medium text-navy">
          Suffix (Optional)
        </Label>
        <Select
          value={suffix || "__NONE__"}
          onValueChange={(v) => {
            setSuffix(v === "__NONE__" ? "" : v);
            clearError("suffix");
          }}
        >
          <SelectTrigger id="signup-suffix" className="h-10 w-full">
            <SelectValue placeholder="None" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__NONE__">None</SelectItem>
            {SUFFIX_OPTIONS.map((option) => (
              <SelectItem key={option} value={option}>
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid gap-1.5">
        <Label
          htmlFor="signup-gender"
          className={cn("text-[0.94rem] font-medium transition-colors", errors.gender ? "text-bad" : "text-navy")}
        >
          Gender
        </Label>
        <Select
          value={gender}
          onValueChange={(v) => {
            setGender(v);
            clearError("gender");
          }}
        >
          <SelectTrigger
            id="signup-gender"
            aria-invalid={!!errors.gender}
            className={cn(
              "h-10 w-full transition-colors",
              errors.gender && "border-bad/80 focus-visible:border-bad focus-visible:ring-bad/30 dark:border-bad",
            )}
          >
            <SelectValue placeholder="Select gender" />
          </SelectTrigger>
          <SelectContent>
            {GENDER_OPTIONS.map((option) => (
              <SelectItem key={option} value={option}>
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {errors.gender && <p className="text-[0.8rem] font-medium text-bad">{errors.gender}</p>}
      </div>
      <InputField
        id="signup-email"
        label="Email address"
        icon={Mail}
        type="email"
        placeholder="you@email.com"
        autoComplete="email"
        value={email}
        hasError={!!errors.email}
        errorText={errors.email}
        onChange={(val) => {
          setEmail(val);
          clearError("email");
        }}
      />
      <InputField
        id="signup-phone"
        label="Phone number"
        icon={Phone}
        type="tel"
        placeholder="09XX XXX XXXX"
        autoComplete="tel"
        maxLength={13}
        value={phone}
        hasError={!!errors.phone}
        errorText={errors.phone}
        hint="Philippine mobile format (e.g. 0917 123 4567)"
        onChange={handlePhoneChange}
      />

      <InputField
        id="signup-password"
        label="Password"
        icon={Lock}
        type="password"
        placeholder="Create password"
        autoComplete="new-password"
        hint="8+ characters: uppercase, lowercase, number, special character."
        value={password}
        hasError={!!errors.password}
        errorText={errors.password}
        onChange={(val) => {
          setPassword(val);
          clearError("password");
        }}
        password
        showPassword={showPassword}
        onTogglePassword={() => setShowPassword((v) => !v)}
      />
      <PasswordChecklist password={password} />
      <InputField
        id="confirm-password"
        label="Confirm password"
        icon={Lock}
        type="password"
        placeholder="Re-enter password"
        autoComplete="new-password"
        value={confirm}
        hasError={!!errors.confirm || isConfirmMismatch || pasteBlocked}
        errorText={
          pasteBlocked
            ? "Pasting is disabled for security. Please type your password manually."
            : isConfirmMismatch
              ? "Passwords do not match."
              : errors.confirm
        }
        success={isConfirmMatch}
        successText="Passwords match."
        onPaste={handleConfirmPaste}
        onChange={(val) => {
          setConfirm(val);
          clearError("confirm");
          if (pasteBlocked) setPasteBlocked(false);
        }}
        password
        showPassword={showConfirm}
        onTogglePassword={() => setShowConfirm((v) => !v)}
      />

      {error && (
        <div className="rounded-lg bg-bad-bg px-3 py-2 text-sm font-medium text-bad space-y-1">
          <p>{error}</p>
          {/already (in use|registered)/i.test(error) && (
            <p className="text-xs font-normal text-navy">
              Already created your account earlier?{" "}
              <Link href="/login" className="font-semibold underline underline-offset-2 hover:text-amber">
                Sign in here
              </Link>{" "}
              to continue verifying with OTP.
            </p>
          )}
        </div>
      )}

      <CheckboxField
        id="agree"
        checked={agree}
        onCheckedChange={(v) => {
          setAgree(v === true);
          clearError("agree");
        }}
        label={
          <>
            I agree to the{" "}
            <Link
              href="/terms"
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="font-semibold text-navy underline underline-offset-2 hover:text-amber"
            >
              Terms
            </Link>{" "}
            and{" "}
            <Link
              href="/privacy"
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="font-semibold text-navy underline underline-offset-2 hover:text-amber"
            >
              Privacy Policy
            </Link>
          </>
        }
        className={cn("mb-1", errors.agree && "text-bad")}
        labelClassName="text-[0.76rem] min-[360px]:text-[0.8rem] sm:text-[0.88rem] whitespace-normal min-[350px]:whitespace-nowrap"
      />

      <Button type="submit" disabled={loading} className="h-11 w-full rounded-full text-[0.96rem] font-semibold">
        {loading ? (
          <>
            <Loader2 className="size-4 animate-spin" /> Creating account…
          </>
        ) : (
          <>
            Create account <ArrowRight className="size-4" />
          </>
        )}
      </Button>
    </form>
  );
}

function SignedUpPanel() {
  const { user } = useAuth();
  const continuePath = user?.role === "SCHOLAR" ? "/scholardashboard" : "/ApplicantsApplication";

  return (
    <SuccessPanel
      title="Account created"
      message={
        <>
          Welcome, <strong>{user?.first_name}</strong>
        </>
      }
      roleLabel="Student account"
      continueHref={continuePath}
    />
  );
}

export default function SignupPage() {
  const { user, loading } = useAuth();
  const [mfaChallenge, setMfaChallenge] = useState<MfaChallengeResponse | null>(null);

  return (
    <AuthShell mode="signup" title="Create your account" subtitle="Start your scholarship application in minutes.">
      {loading ? (
        <div className="grid gap-4">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-11 w-full rounded-full" />
        </div>
      ) : !user && mfaChallenge ? (
        <MfaVerificationStep
          challenge={mfaChallenge}
          purpose={mfaChallenge.mfaPurpose ?? "REGISTER"}
          onSuccess={() => setMfaChallenge(null)}
          onCancel={() => setMfaChallenge(null)}
        />
      ) : !user ? (
        <div className="grid gap-6">
          <ModeTabs active="signup" />
          <SignUpForm onMfaRequired={setMfaChallenge} />
          <SocialBlock onMfaRequired={setMfaChallenge} />
          <p className="text-center text-[0.92rem] text-muted-foreground">
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-navy underline underline-offset-2 hover:text-amber">
              Sign in
            </Link>
          </p>
        </div>
      ) : (
        <SignedUpPanel />
      )}
    </AuthShell>
  );
}
