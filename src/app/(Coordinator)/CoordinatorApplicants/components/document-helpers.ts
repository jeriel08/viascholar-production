import type {
  ConfirmedDataShape,
  EditableGradeItem,
  ExtractedDataShape,
  ExtractedGradeRaw,
} from "@/app/(Students)/(Applicants)/ApplicantsApplication/components/DocumentReviewDialog/types";
import type { DocumentStatus, ScholarDocument } from "@/lib/api/documents";
import type { BadgeVariant } from "./applicant-helpers";

export function getDocStatusMeta(status: DocumentStatus): { label: string; variant: BadgeVariant } {
  switch (status) {
    case "VERIFIED":
      return { label: "Verified", variant: "default" };
    case "STUDENT_CONFIRMED":
      return { label: "Confirmed", variant: "secondary" };
    case "PASSED_PRECHECK":
      return { label: "Pre-check passed", variant: "secondary" };
    case "NEEDS_REUPLOAD":
      return { label: "Needs re-upload", variant: "destructive" };
    case "REJECTED":
      return { label: "Rejected", variant: "destructive" };
    case "PENDING":
      return { label: "Analyzing with AI...", variant: "outline" };
    default:
      return { label: "Pending", variant: "outline" };
  }
}

function toNumberOrEmpty(value: unknown): number | "" {
  if (value === null || value === undefined || value === "") return "";
  const n = Number(value);
  return Number.isNaN(n) ? "" : n;
}

// Editable rows for the coordinator verify dialog — student-confirmed data
// wins, otherwise fall back to the OCR-extracted grades.
export function toEditableGradeItems(doc: ScholarDocument): EditableGradeItem[] {
  const confirmed = (doc.confirmed_data ?? {}) as ConfirmedDataShape;
  const extracted = (doc.extracted_data ?? {}) as ExtractedDataShape;
  const rawList: ExtractedGradeRaw[] =
    Array.isArray(confirmed.grade_items) && confirmed.grade_items.length > 0
      ? confirmed.grade_items
      : Array.isArray(extracted.grades)
        ? extracted.grades
        : [];
  return rawList.map((g, idx) => ({
    id: `grade-${idx}-${Date.now()}`,
    subject_code: String(g.subject_code || ""),
    subject_name: String(g.subject_name || g.subject_code || `Subject ${idx + 1}`),
    units: g.units != null && !Number.isNaN(Number(g.units)) ? Number(g.units) : 1,
    grade: toNumberOrEmpty(g.grade),
    semester: g.semester ? String(g.semester) : undefined,
  }));
}

export function isForm138Document(doc?: { document_type?: string | null; extracted_data?: unknown } | null): boolean {
  const extracted = (doc?.extracted_data ?? {}) as ExtractedDataShape;
  if (extracted.detected_document_type === "FORM_138") return true;
  return /138|137|form\s*9|sf9|report\s*card|high\s*school|shs|senior\s*high/i.test(doc?.document_type || "");
}

export function isTorDocument(doc?: { document_type?: string | null; extracted_data?: unknown } | null): boolean {
  const extracted = (doc?.extracted_data ?? {}) as ExtractedDataShape;
  if (extracted.detected_document_type === "TRANSCRIPT_OF_RECORDS") return true;
  return /\btor\b|transcript/i.test(doc?.document_type || "");
}

function buildSpecialCodeSet(specialCodes?: Record<string, string> | null): Set<string> {
  const set = new Set<string>();
  if (!specialCodes || typeof specialCodes !== "object") return set;
  for (const rawKey of Object.keys(specialCodes)) {
    const trimmed = rawKey.trim().toLowerCase();
    if (!trimmed) continue;
    set.add(trimmed);
    const asNum = Number(trimmed);
    if (Number.isFinite(asNum)) {
      set.add(String(asNum));
      set.add(asNum.toFixed(1));
    }
  }
  return set;
}

export function computeWeightedGwa(
  items: Array<{
    subject_code?: string;
    subject_name?: string;
    units?: number | string | null;
    grade?: number | string | null;
  }>,
  opts?: { isForm138?: boolean; gradingLegend?: ExtractedDataShape["grading_legend"] },
): number | null {
  if (!Array.isArray(items) || items.length === 0) return null;

  const isForm138 = Boolean(opts?.isForm138);
  const scale = opts?.gradingLegend?.grading_scale;
  const specialCodes = buildSpecialCodeSet(opts?.gradingLegend?.special_codes);

  const validItems = items.filter((item) => {
    if (item.grade === null || item.grade === undefined) return false;
    const rawStr = String(item.grade).trim().toLowerCase();
    const num = Number(item.grade);
    if (!rawStr || !Number.isFinite(num) || num <= 0 || num > 100) return false;
    if (specialCodes.has(rawStr) || specialCodes.has(String(num)) || specialCodes.has(num.toFixed(1))) {
      return false;
    }
    if (scale === "NUMERIC_4_POINT" && num > 4.0) return false;
    if (scale === "NUMERIC_5_POINT" && num > 5.0) return false;
    return true;
  });

  if (validItems.length === 0) return null;

  if (isForm138) {
    const hasMapeh = validItems.some((i) => /^mapeh$/i.test(String(i.subject_code || i.subject_name || "").trim()));
    const mapehSubSubjects = /^(music|arts|physical education|pe|health)$/i;
    const coreItems = hasMapeh
      ? validItems.filter(
          (i) =>
            !mapehSubSubjects.test(String(i.subject_name || "").trim()) &&
            !mapehSubSubjects.test(String(i.subject_code || "").trim()),
        )
      : validItems;

    let sum = 0;
    let count = 0;
    for (const item of coreItems) {
      const num = Number(item.grade);
      if (Number.isFinite(num)) {
        sum += num;
        count += 1;
      }
    }
    return count > 0 ? Number((sum / count).toFixed(2)) : null;
  }

  let totalUnits = 0;
  let weightedSum = 0;
  for (const item of validItems) {
    const num = Number(item.grade);
    let weight = 1;
    if (item.units !== null && item.units !== undefined && String(item.units).trim() !== "") {
      const parsedUnits = Number(item.units);
      if (Number.isFinite(parsedUnits)) {
        weight = parsedUnits;
      }
    }
    if (weight <= 0) continue;
    totalUnits += weight;
    weightedSum += num * weight;
  }

  return totalUnits > 0 ? Number((weightedSum / totalUnits).toFixed(2)) : null;
}

export function normalizeGwaToPercent(rawGwa: number, scaleType: string): number {
  if (!Number.isFinite(rawGwa)) return 0;
  if (scaleType === "PERCENTAGE_100") {
    return Number(Math.min(100, Math.max(0, rawGwa)).toFixed(2));
  }
  if (scaleType === "NUMERIC_5_POINT") {
    // 1.00 = 100%, 3.00 = 75%
    if (rawGwa <= 1.0) return 100;
    if (rawGwa <= 3.0) {
      return Number((100 - ((rawGwa - 1.0) / 2.0) * 25).toFixed(2));
    }
    return Number(Math.max(0, 75 - ((rawGwa - 3.0) / 2.0) * 25).toFixed(2));
  }
  // NUMERIC_4_POINT (UM piecewise: 2.00 = 75%, 3.00 = 85%, 3.50 = 90%, 4.00 = 100%)
  if (rawGwa >= 4.0) return 100;
  if (rawGwa >= 3.5) {
    return Number((90 + ((rawGwa - 3.5) / 0.5) * 10).toFixed(2));
  }
  if (rawGwa >= 2.0) {
    return Number((75 + ((rawGwa - 2.0) / 1.5) * 15).toFixed(2));
  }
  return Number(Math.max(0, 75 - ((2.0 - rawGwa) / 1.0) * 25).toFixed(2));
}

export function resolveScaleType(rawGwa: number | null, legend?: ExtractedDataShape["grading_legend"]): string {
  if (legend?.grading_scale) return legend.grading_scale;
  if (rawGwa != null && Number.isFinite(rawGwa)) {
    if (rawGwa >= 1.0 && rawGwa <= 4.0) {
      return rawGwa > 3.0 || legend?.highest_grade === 4 ? "NUMERIC_4_POINT" : "NUMERIC_5_POINT";
    }
    if (rawGwa > 5.0) return "PERCENTAGE_100";
  }
  return "NUMERIC_4_POINT";
}

export interface DocumentVerificationFlag {
  code: "BELOW_THRESHOLD" | "FAILED_SUBJECTS" | "FORENSIC_ADVISORY" | "MISSING_GWA";
  title: string;
  detail: string;
  severity: "destructive" | "warning";
}

function isFailingGradeValue(
  rawGrade: number | "",
  scaleType: string,
  legend?: ExtractedDataShape["grading_legend"],
): boolean {
  if (rawGrade === "") return false;
  const num = Number(rawGrade);
  if (!Number.isFinite(num)) return false;

  const specialCodes = legend?.special_codes;
  if (specialCodes && typeof specialCodes === "object") {
    for (const [key, label] of Object.entries(specialCodes)) {
      const k = key.trim().toLowerCase();
      if (k === String(num).toLowerCase() || k === num.toFixed(1)) {
        return !/^(passed|psd)$/i.test(String(label || "").trim());
      }
    }
  }

  if (scaleType === "NUMERIC_4_POINT") {
    return num < (legend?.passing_grade ?? 2.0) || num > 4.0;
  }
  if (scaleType === "NUMERIC_5_POINT") {
    return num > (legend?.passing_grade ?? 3.0);
  }
  return num < (legend?.passing_grade ?? 75);
}

export function detectDocumentVerificationFlags(params: {
  generalAverage: string;
  gradeItems: EditableGradeItem[];
  extractedData: ExtractedDataShape;
  globalThreshold: number;
}): DocumentVerificationFlag[] {
  const { generalAverage, gradeItems, extractedData, globalThreshold } = params;
  const flags: DocumentVerificationFlag[] = [];
  const legend = extractedData.grading_legend;

  const trimmedGa = generalAverage.trim();
  const rawGa = trimmedGa !== "" ? Number(trimmedGa) : Number.NaN;
  const hasValidGa = Number.isFinite(rawGa) && rawGa > 0;
  const scaleType = resolveScaleType(hasValidGa ? rawGa : null, legend);

  if (hasValidGa) {
    const normalizedPercent = normalizeGwaToPercent(rawGa, scaleType);
    if (normalizedPercent < globalThreshold) {
      flags.push({
        code: "BELOW_THRESHOLD",
        severity: "destructive",
        title: `Below ${globalThreshold}% Threshold`,
        detail: `Reported GWA ${rawGa.toFixed(2)} (${normalizedPercent.toFixed(2)}% universal equivalent) is below the required ${globalThreshold}% scholarship threshold.`,
      });
    }
  } else if (gradeItems.length > 0) {
    flags.push({
      code: "MISSING_GWA",
      severity: "warning",
      title: "Missing General Average / GWA",
      detail: "No General Average / GWA is entered for this document.",
    });
  }

  const flaggedSubjects = gradeItems.filter((item) => isFailingGradeValue(item.grade, scaleType, legend));
  if (flaggedSubjects.length > 0) {
    const preview = flaggedSubjects
      .slice(0, 4)
      .map((item) => `${item.subject_code.trim() || item.subject_name.trim() || "Subject"} (${item.grade})`)
      .join(", ");
    const suffix = flaggedSubjects.length > 4 ? `, and ${flaggedSubjects.length - 4} more` : "";
    flags.push({
      code: "FAILED_SUBJECTS",
      severity: "destructive",
      title: `${flaggedSubjects.length} Flagged / Failing Subject(s)`,
      detail: `${preview}${suffix}`,
    });
  }

  const forensic = extractedData.forensic_analysis;
  const validationFlags = Array.isArray(extractedData.validation_flags) ? extractedData.validation_flags : [];
  if (forensic?.is_flagged || forensic?.summary || validationFlags.length > 0) {
    flags.push({
      code: "FORENSIC_ADVISORY",
      severity: "warning",
      title: "Document Advisory Flag",
      detail:
        forensic?.summary ||
        (validationFlags.length > 0 ? validationFlags.join("; ") : null) ||
        "This document has an automated verification advisory.",
    });
  }

  return flags;
}

export function initialDocSummary(doc: ScholarDocument): { academicYear: string; generalAverage: string } {
  const confirmed = (doc.confirmed_data ?? {}) as ConfirmedDataShape;
  const extracted = (doc.extracted_data ?? {}) as ExtractedDataShape;
  const rawGa = confirmed.general_average ?? extracted.general_average;
  const numGa = rawGa !== null && rawGa !== undefined && String(rawGa).trim() !== "" ? Number(rawGa) : Number.NaN;

  let resolvedGa = Number.isFinite(numGa) && numGa > 0 ? String(rawGa) : "";
  if (!resolvedGa) {
    const gradeItems =
      Array.isArray(confirmed.grade_items) && confirmed.grade_items.length > 0
        ? confirmed.grade_items
        : Array.isArray(extracted.grades)
          ? extracted.grades
          : [];
    const computed = computeWeightedGwa(
      gradeItems.map((g) => ({
        subject_code: String(g.subject_code || ""),
        subject_name: String(g.subject_name || ""),
        units: g.units,
        grade: g.grade,
      })),
      {
        isForm138: isForm138Document(doc),
        gradingLegend: extracted.grading_legend,
      },
    );
    if (computed !== null) {
      resolvedGa = computed.toFixed(2);
    }
  }

  return {
    academicYear: String(confirmed.academic_year || extracted.academic_year || ""),
    generalAverage: resolvedGa,
  };
}

const GRADE_DOC_TYPES = new Set([
  "FORM_138",
  "FORM 138 / FORM 9",
  "TOR",
  "TRANSCRIPT_OF_RECORDS",
  "REPORT_CARD",
  "CERTIFICATE_OF_GRADES",
  "CERTIFICATE OF GRADES",
  "CCG",
]);

export function hasVerifiedApplicantDoc(docs: ScholarDocument[] | null): boolean {
  return Boolean(docs?.some((d) => d.status === "VERIFIED"));
}

export function findPrimaryVerifyDocument(docs: ScholarDocument[] | null): ScholarDocument | null {
  if (!docs || docs.length === 0) return null;
  const isGradeDoc = (d: ScholarDocument) => GRADE_DOC_TYPES.has((d.document_type || "").trim().toUpperCase());

  return (
    docs.find((d) => d.status === "STUDENT_CONFIRMED" && isGradeDoc(d)) ||
    docs.find((d) => d.status === "STUDENT_CONFIRMED") ||
    docs.find((d) => d.status !== "VERIFIED" && isGradeDoc(d)) ||
    docs.find((d) => d.status !== "VERIFIED") ||
    docs[0]
  );
}
