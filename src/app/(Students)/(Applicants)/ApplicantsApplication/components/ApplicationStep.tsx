"use client";

import { useEffect, useMemo, useState } from "react";
import { TRACKS } from "@/app/(Authentication)/components/data";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  type AcademicProgram,
  getStaffContacts,
  listAcademicPrograms,
  listSchools,
  type School,
  type StaffContacts,
} from "@/lib/api/settings";
import {
  type ApplicationFormValues,
  YEAR_LEVEL_OPTIONS,
} from "@/lib/validation";
import { parseApplicationForm } from "./wizard-helpers";

interface ApplicationStepProps {
  prefill: Record<string, string>;
  hasApplication: boolean;
  hasConfirmedDoc?: boolean;
  onSubmit: (values: ApplicationFormValues) => Promise<void>;
}

const EMPTY_VALUES: Record<string, string> = {
  scholarship_track: "",
  student_number: "",
  student_address: "",
  course_of_study: "",
  current_year_level: "",
  school_name: "",
  school_address: "",
  relative_employee: "",
};

function stripSchoolParentheses(name?: string): string {
  return (name || "")
    .replace(/\s*\([^)]*\)\s*/g, " ")
    .replace(/[()]/g, "")
    .trim();
}

function normalizePrefill(
  prefill: Record<string, string>,
): Record<string, string> {
  const merged = { ...EMPTY_VALUES, ...prefill };
  if (merged.school_name) {
    merged.school_name = stripSchoolParentheses(merged.school_name);
  }
  return merged;
}

const FIELD_INPUT = "h-11! bg-white! text-sm! md:text-sm!";

function Field({
  id,
  label,
  required,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col">
      <Label
        htmlFor={id}
        className="mb-2 block text-sm! font-semibold text-navy"
      >
        {label} {required && <span className="text-amber">*</span>}
      </Label>
      {children}
      {hint && !error && (
        <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>
      )}
      {error && (
        <p className="mt-1.5 text-xs font-medium text-destructive">{error}</p>
      )}
    </div>
  );
}

export function ApplicationStep({
  prefill,
  hasApplication: _hasApplication,
  hasConfirmedDoc = false,
  onSubmit,
}: ApplicationStepProps) {
  const [values, setValues] = useState<Record<string, string>>(() =>
    normalizePrefill(prefill),
  );
  const [pristine, setPristine] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [programs, setPrograms] = useState<AcademicProgram[]>([]);
  const [schools, setSchools] = useState<School[]>([]);
  const [staffContacts, setStaffContacts] = useState<StaffContacts>({
    grantor_email: "grantor@viascholar.com",
    coordinator_email: "coordinator@viascholar.com",
  });
  const [loadingOptions, setLoadingOptions] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      listAcademicPrograms(true),
      listSchools(true),
      getStaffContacts(),
    ])
      .then(([progsRes, schsRes, contactsRes]) => {
        if (!active) return;
        if (progsRes.status === "fulfilled") setPrograms(progsRes.value);
        if (schsRes.status === "fulfilled") setSchools(schsRes.value);
        if (contactsRes.status === "fulfilled" && contactsRes.value) {
          setStaffContacts(contactsRes.value);
        }
        setLoadingOptions(false);
      })
      .catch((err) => {
        console.error("Failed to fetch programs or schools:", err);
        if (active) setLoadingOptions(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Auto-fill school address when a listed school is loaded or prefilled
  const schoolName = values.school_name;
  const schoolAddress = values.school_address;

  useEffect(() => {
    if (loadingOptions) return;
    if (schoolName) {
      const normalizedSchoolName = stripSchoolParentheses(schoolName);
      const match = schools.find(
        (s) =>
          stripSchoolParentheses(s.school_name).toLowerCase() ===
          normalizedSchoolName.toLowerCase(),
      );
      if (match?.address && !schoolAddress?.trim()) {
        setValues((prev) => ({ ...prev, school_address: match.address ?? "" }));
      }
    }
  }, [loadingOptions, schools, schoolName, schoolAddress]);

  // Higher-education schools only (excluding DepEd high-school options)
  const collegeSchools = useMemo(() => {
    return schools.filter(
      (s) =>
        s.is_active &&
        !/deped|high\s*school|senior\s*high/i.test(s.school_name) &&
        !/deped/i.test(s.school_code || ""),
    );
  }, [schools]);

  interface ComboboxOption {
    label: string;
    value: string;
    code?: string;
    category?: string;
    address?: string;
  }

  const schoolOptions = useMemo<ComboboxOption[]>(() => {
    return collegeSchools.map((s) => {
      const cleanName = stripSchoolParentheses(s.school_name);
      return {
        label: s.school_code ? `${cleanName} (${s.school_code})` : cleanName,
        value: cleanName,
        code: s.school_code ?? undefined,
        address: s.address ?? undefined,
      };
    });
  }, [collegeSchools]);

  const programOptions = useMemo<ComboboxOption[]>(() => {
    return programs
      .filter((p) => p.is_active)
      .map((p) => ({
        label: p.program_code
          ? `${p.program_name} (${p.program_code})`
          : p.program_name,
        value: p.program_name,
        code: p.program_code ?? undefined,
        category: p.category || "College Programs",
      }));
  }, [programs]);

  const selectedProgramOption = useMemo<ComboboxOption | null>(() => {
    if (!values.course_of_study) return null;
    return (
      programOptions.find(
        (p) =>
          p.value.toLowerCase() === values.course_of_study.toLowerCase() ||
          (p.code &&
            p.code.toLowerCase() === values.course_of_study.toLowerCase()),
      ) ?? null
    );
  }, [values.course_of_study, programOptions]);

  const selectedSchoolOption = useMemo<ComboboxOption | null>(() => {
    if (!values.school_name) return null;
    return (
      schoolOptions.find(
        (s) =>
          s.value.toLowerCase() === values.school_name.toLowerCase() ||
          (s.code && s.code.toLowerCase() === values.school_name.toLowerCase()),
      ) ?? null
    );
  }, [values.school_name, schoolOptions]);

  // Pick up profile data once it arrives, without clobbering user edits.
  useEffect(() => {
    if (pristine) setValues(normalizePrefill(prefill));
  }, [prefill, pristine]);

  const set = (key: string, value: string) => {
    setValues((v) => ({ ...v, [key]: value }));
    setPristine(false);
    setFieldErrors((e) => {
      if (!e[key]) return e;
      const next = { ...e };
      delete next[key];
      return next;
    });
  };

  const handleStudentNumberChange = (val: string) => {
    const digits = val.replace(/\D/g, "").slice(0, 12);
    set("student_number", digits);
  };

  const handleStudentNumberKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    if (
      e.key === "Backspace" ||
      e.key === "Delete" ||
      e.key === "Tab" ||
      e.key === "Escape" ||
      e.key === "Enter" ||
      e.key === "ArrowLeft" ||
      e.key === "ArrowRight" ||
      e.key === "ArrowUp" ||
      e.key === "ArrowDown" ||
      (e.ctrlKey &&
        (e.key === "a" || e.key === "c" || e.key === "v" || e.key === "x"))
    ) {
      return;
    }
    if (!/^[0-9]$/.test(e.key)) {
      e.preventDefault();
    }
  };

  const handleRelativeEmployeeChange = (val: string) => {
    // Strip numbers and disallowed special characters; permit letters, spaces, dots, hyphens, and apostrophes
    const clean = val.replace(/[^a-zA-ZÀ-ÿñÑ\s.\-']/g, "");
    set("relative_employee", clean);
  };

  const handleRelativeEmployeeKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    // Allow modifier keys, control shortcuts, and multi-char navigation keys
    if (e.key.length > 1 || e.ctrlKey || e.metaKey || e.altKey) {
      return;
    }
    // Block numbers and disallowed special characters; allow letters, spaces, dots, hyphens, and apostrophes
    if (!/^[a-zA-ZÀ-ÿñÑ\s.\-']$/.test(e.key)) {
      e.preventDefault();
    }
  };

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const { data, fieldErrors: errors } = parseApplicationForm(values);
    if (!loadingOptions) {
      if (values.course_of_study && !selectedProgramOption) {
        errors.course_of_study =
          "Please select a program from the listed options.";
      }
      if (values.school_name && !selectedSchoolOption) {
        errors.school_name = "Please select a school from the listed options.";
      }
    }
    setFieldErrors(errors);
    if (!data || Object.keys(errors).length > 0) return;
    setSubmitting(true);
    setServerError("");
    try {
      await onSubmit(data);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to submit application.";
      if (
        msg.toLowerCase().includes("relative employee") ||
        msg.toLowerCase().includes("relative") ||
        msg.toLowerCase().includes("1 scholar per employee")
      ) {
        setFieldErrors((prev) => ({ ...prev, relative_employee: msg }));
      }
      setServerError(msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card className="rounded-[18px]! border-border bg-white shadow-xs">
      <CardHeader className="px-5 pt-5 pb-3 sm:px-8 sm:pt-7 sm:pb-4">
        <CardTitle className="text-lg! font-bold text-navy">
          Applicant Details
        </CardTitle>
        <CardDescription className="text-sm!">
          Provide your scholarship track, school information, and affiliation
          details.
        </CardDescription>
      </CardHeader>
      <CardContent className="px-5 pb-5 sm:px-8 sm:pb-8">
        <form onSubmit={handleSubmit} className="flex flex-col gap-5 sm:gap-6">
          <Field
            id="app-track"
            label="Scholarship track"
            required
            error={fieldErrors.scholarship_track}
          >
            <Select
              value={values.scholarship_track}
              onValueChange={(v) => set("scholarship_track", v)}
            >
              <SelectTrigger
                id="app-track"
                size="lg"
                className={`${FIELD_INPUT} w-full`}
                aria-label="Scholarship track"
              >
                <SelectValue placeholder="Select your track" />
              </SelectTrigger>
              <SelectContent>
                {TRACKS.map((t) => (
                  <SelectItem key={t} value={t} className="text-sm!">
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-6">
            <Field
              id="app-student-number"
              label="Student number"
              required
              hint="5–12 numerical digits only (exclude dashes or special characters)."
              error={fieldErrors.student_number}
            >
              <Input
                id="app-student-number"
                type="text"
                inputMode="numeric"
                maxLength={12}
                placeholder="e.g. 202300123"
                value={values.student_number}
                onChange={(e) => handleStudentNumberChange(e.target.value)}
                onKeyDown={handleStudentNumberKeyDown}
                className={FIELD_INPUT}
              />
            </Field>
            <Field
              id="app-year-level"
              label="Current year level"
              required
              error={fieldErrors.current_year_level}
            >
              <Select
                value={values.current_year_level}
                onValueChange={(v) => set("current_year_level", v)}
              >
                <SelectTrigger
                  id="app-year-level"
                  size="lg"
                  className={`${FIELD_INPUT} w-full`}
                  aria-label="Current year level"
                >
                  <SelectValue placeholder="Select year level" />
                </SelectTrigger>
                <SelectContent>
                  {YEAR_LEVEL_OPTIONS.map((opt) => (
                    <SelectItem
                      key={opt.value}
                      value={opt.value}
                      className="text-sm!"
                    >
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>

          <div className="space-y-2">
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-6 items-start">
              <Field
                id="app-course"
                label="Program"
                required
                error={fieldErrors.course_of_study}
              >
                <Combobox<ComboboxOption>
                  items={programOptions}
                  value={selectedProgramOption}
                  onValueChange={(selected) => {
                    if (!selected) {
                      set("course_of_study", "");
                      return;
                    }
                    set("course_of_study", selected.value);
                  }}
                  filter={(item, query) => {
                    const q = query.trim().toLowerCase();
                    if (!q) return true;
                    const text =
                      `${item.label} ${item.code ?? ""} ${item.value}`.toLowerCase();
                    return text.includes(q);
                  }}
                  itemToStringValue={(item) => item?.label ?? ""}
                  isItemEqualToValue={(a, b) => a?.value === b?.value}
                  disabled={loadingOptions}
                >
                  <ComboboxInput
                    id="app-course"
                    placeholder={
                      loadingOptions
                        ? "Loading programs..."
                        : "Type or search your program..."
                    }
                    className={`w-full ${FIELD_INPUT} rounded-md border border-input`}
                    showClear
                  />
                  <ComboboxContent className="bg-white border border-border shadow-lg z-50">
                    <ComboboxEmpty className="p-3 text-center">
                      <p className="text-xs text-muted-foreground">
                        No matching accredited programs found.
                      </p>
                    </ComboboxEmpty>
                    <ComboboxList className="max-h-60 overflow-y-auto p-1">
                      {(item: ComboboxOption) => (
                        <ComboboxItem
                          key={item.value}
                          value={item}
                          className="py-2 px-2.5 cursor-pointer rounded-md hover:bg-slate-50 transition-colors"
                        >
                          <div className="flex flex-col text-left min-w-0 pr-4">
                            <span className="text-sm font-medium text-foreground">
                              {item.label}
                            </span>
                            {item.category && (
                              <span className="text-[11px] text-muted-foreground">
                                {item.category}
                              </span>
                            )}
                          </div>
                        </ComboboxItem>
                      )}
                    </ComboboxList>
                  </ComboboxContent>
                </Combobox>
              </Field>

              <Field
                id="app-school-name"
                label="School name"
                required
                error={fieldErrors.school_name}
              >
                <Combobox<ComboboxOption>
                  items={schoolOptions}
                  value={selectedSchoolOption}
                  onValueChange={(selected) => {
                    if (!selected) {
                      set("school_name", "");
                      set("school_address", "");
                      return;
                    }
                    set("school_name", selected.value);
                    const chosenSchool = schools.find(
                      (s) =>
                        stripSchoolParentheses(s.school_name).toLowerCase() ===
                        selected.value.toLowerCase(),
                    );
                    set(
                      "school_address",
                      chosenSchool?.address?.trim() ||
                        "Partner Institution Campus",
                    );
                  }}
                  filter={(item, query) => {
                    const q = query.trim().toLowerCase();
                    if (!q) return true;
                    const text =
                      `${item.label} ${item.code ?? ""} ${item.value}`.toLowerCase();
                    return text.includes(q);
                  }}
                  itemToStringValue={(item) => item?.label ?? ""}
                  isItemEqualToValue={(a, b) => a?.value === b?.value}
                  disabled={loadingOptions}
                >
                  <ComboboxInput
                    id="app-school-name"
                    placeholder={
                      loadingOptions
                        ? "Loading schools..."
                        : "Type or search school name or acronym (e.g. USEP, UM, ADDU)..."
                    }
                    onKeyDown={(e) => {
                      if (e.key === "(" || e.key === ")") {
                        e.preventDefault();
                      }
                    }}
                    className={`w-full ${FIELD_INPUT} rounded-md border border-input`}
                    showClear
                  />
                  <ComboboxContent className="bg-white border border-border shadow-lg z-50">
                    <ComboboxEmpty className="p-3 text-center">
                      <p className="text-xs text-muted-foreground">
                        No matching accredited schools found.
                      </p>
                    </ComboboxEmpty>
                    <ComboboxList className="max-h-60 overflow-y-auto p-1">
                      {(item: ComboboxOption) => (
                        <ComboboxItem
                          key={item.value}
                          value={item}
                          className="py-2 px-2.5 cursor-pointer rounded-md hover:bg-slate-50 transition-colors"
                        >
                          <div className="flex flex-col text-left min-w-0 pr-4">
                            <span className="text-sm font-medium text-foreground">
                              {item.label}
                            </span>
                            {item.address && (
                              <span className="text-[11px] text-muted-foreground truncate">
                                {item.address}
                              </span>
                            )}
                          </div>
                        </ComboboxItem>
                      )}
                    </ComboboxList>
                  </ComboboxContent>
                </Combobox>
                {values.school_address &&
                  values.school_address !== "Partner Institution Campus" &&
                  selectedSchoolOption && (
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      <span className="font-semibold text-navy/70">
                        Campus:
                      </span>{" "}
                      {values.school_address}
                    </p>
                  )}
              </Field>
            </div>

            <p className="text-xs text-muted-foreground">
              School or program not listed?{" "}
              <a
                href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
                  staffContacts.grantor_email,
                )}&cc=${encodeURIComponent(staffContacts.coordinator_email)}&su=${encodeURIComponent(
                  "[ViaScholar] Request to Add School or Academic Program",
                )}&body=${encodeURIComponent(
                  "Hello ViaScholar Team,\n\nI would like to request adding my school and/or academic program to the application options:\n\n- School Name: \n- Campus Address: \n- Program Name: \n\nThank you!",
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-navy underline underline-offset-2 hover:text-navy/80"
              >
                Email the Grantor (CC: Coordinator) via Gmail
              </a>
              .
            </p>
          </div>

          <Field
            id="app-student-address"
            label="Home address"
            required
            error={fieldErrors.student_address}
          >
            <Input
              id="app-student-address"
              placeholder="Street, barangay, city"
              value={values.student_address}
              onChange={(e) => set("student_address", e.target.value)}
              className={FIELD_INPUT}
            />
          </Field>
          <Field
            id="app-relative"
            label="Relative employed by partner"
            required
            hint="Company policy allows only 1 scholar per employee. Letters, spaces, and periods only (e.g. for middle initials)."
            error={fieldErrors.relative_employee}
          >
            <Input
              id="app-relative"
              placeholder="e.g. Juan P. Dela Cruz"
              value={values.relative_employee}
              onChange={(e) => handleRelativeEmployeeChange(e.target.value)}
              onKeyDown={handleRelativeEmployeeKeyDown}
              className={FIELD_INPUT}
            />
          </Field>

          {serverError && (
            <div className="rounded-[10px] border border-destructive/30 bg-bad-bg px-3.5 py-3 text-sm leading-relaxed text-destructive">
              {serverError}
            </div>
          )}

          <div className="flex justify-end pt-4 sm:pt-5 border-t border-border/60 mt-1">
            <Button
              type="submit"
              className="h-11 px-6 text-sm! font-semibold shadow-xs"
              disabled={submitting}
            >
              {submitting
                ? hasConfirmedDoc
                  ? "Saving changes..."
                  : "Saving details..."
                : hasConfirmedDoc
                  ? "Save changes"
                  : "Next: Upload Documents"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
