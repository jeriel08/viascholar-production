"use client";

import { AlertTriangle, BookOpen, CheckCircle2, ExternalLink, X } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  getCoordinatorEnrollmentDetails,
  reviewCoordinatorEnrollment,
  type TermEnrollment,
} from "@/lib/api/enrollment";
import { EnrollmentAuditSkeleton } from "./EnrollmentAuditSkeleton";
import { EnrollmentRejectDialog } from "./EnrollmentRejectDialog";
import { EnrollmentRequestChangesDialog } from "./EnrollmentRequestChangesDialog";

interface EnrollmentAuditDrawerProps {
  enrollmentId: number | null;
  open: boolean;
  onClose: () => void;
  onReviewed: () => void;
}

export function EnrollmentAuditDrawer({ enrollmentId, open, onClose, onReviewed }: EnrollmentAuditDrawerProps) {
  const [loading, setLoading] = useState(false);
  const [enrollment, setEnrollment] = useState<TermEnrollment | null>(null);
  const [activeDocTab, setActiveDocTab] = useState<"COR" | "SOA">("COR");

  // Review & Dialog states
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [requestChangesOpen, setRequestChangesOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [coordinatorNotes, setCoordinatorNotes] = useState("");
  const [approvedAmount, setApprovedAmount] = useState<number>(0);

  useEffect(() => {
    if (!enrollmentId || !open) return;
    const currentId = enrollmentId;
    async function loadData() {
      try {
        setLoading(true);
        const data = await getCoordinatorEnrollmentDetails(currentId);
        setEnrollment(data);
        setApprovedAmount(Number(data.total_assessment) || 0);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to load enrollment details.";
        toast.error(msg);
        onClose();
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [enrollmentId, open, onClose]);

  if (!open || !enrollmentId) return null;

  const handleVerify = async () => {
    try {
      setIsSubmitting(true);
      const res = await reviewCoordinatorEnrollment(enrollmentId, {
        action: "VERIFY",
        approved_amount: approvedAmount,
      });
      toast.success(res.message);
      onReviewed();
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to verify enrollment documents.";
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleApprove = async () => {
    try {
      setIsSubmitting(true);
      const res = await reviewCoordinatorEnrollment(enrollmentId, {
        action: "APPROVE",
        approved_amount: approvedAmount,
      });
      toast.success(res.message);
      onReviewed();
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to accept and endorse enrollment.";
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRequestChanges = async () => {
    try {
      setIsSubmitting(true);
      const res = await reviewCoordinatorEnrollment(enrollmentId, {
        action: "REQUEST_CHANGES",
        coordinator_notes: coordinatorNotes,
      });
      toast.success(res.message);
      setRequestChangesOpen(false);
      setCoordinatorNotes("");
      onReviewed();
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to request changes.";
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReject = async () => {
    try {
      setIsSubmitting(true);
      const res = await reviewCoordinatorEnrollment(enrollmentId, {
        action: "REJECT",
        coordinator_notes: coordinatorNotes,
      });
      toast.success(res.message);
      setRejectOpen(false);
      setCoordinatorNotes("");
      onReviewed();
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to reject enrollment.";
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(val || 0);
  };

  const activeDoc = activeDocTab === "COR" ? enrollment?.cor_document : enrollment?.soa_document;
  const rawDocUrl =
    activeDoc?.file_url ||
    (enrollment?.is_consolidated
      ? activeDocTab === "COR"
        ? enrollment?.soa_document?.file_url
        : enrollment?.cor_document?.file_url
      : undefined);

  const isValidDocUrl = Boolean(
    rawDocUrl &&
      (rawDocUrl.startsWith("http://") ||
        rawDocUrl.startsWith("https://") ||
        rawDocUrl.startsWith("blob:") ||
        rawDocUrl.startsWith("data:")),
  );
  const activeDocUrl = isValidDocUrl ? rawDocUrl : null;

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex justify-end transition-opacity">
      <div className="w-full max-w-6xl bg-slate-50 h-full flex flex-col shadow-2xl overflow-hidden border-l border-slate-200">
        {/* Drawer Header */}
        <div className="bg-white px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-lg font-bold text-slate-900">Start-of-Term Audit & Endorsement</h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {enrollment?.scholar_profile?.first_name} {enrollment?.scholar_profile?.last_name} •{" "}
              {enrollment?.scholar_profile?.school_name} ({enrollment?.academic_year} • {enrollment?.semester})
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
          >
            <X className="size-5" />
          </button>
        </div>

        {loading || !enrollment ? (
          <EnrollmentAuditSkeleton />
        ) : (
          <div className="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-12 gap-0">
            {/* Left: Document Viewer */}
            <div className="lg:col-span-6 bg-slate-900 border-r border-slate-800 flex flex-col h-full overflow-hidden">
              <div className="bg-slate-800/80 px-4 py-2 flex items-center justify-between border-b border-slate-700 shrink-0">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setActiveDocTab("COR")}
                    className={`px-3 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      activeDocTab === "COR" ? "bg-[#0a4f42] text-white" : "text-slate-300 hover:bg-slate-700"
                    }`}
                  >
                    Proof of Subjects (COR)
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveDocTab("SOA")}
                    className={`px-3 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      activeDocTab === "SOA" ? "bg-[#0a4f42] text-white" : "text-slate-300 hover:bg-slate-700"
                    }`}
                  >
                    Proof of Billing (SOA)
                  </button>
                </div>

                {activeDocUrl && (
                  <a
                    href={activeDocUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-teal-400 hover:text-teal-300 flex items-center gap-1 font-medium"
                  >
                    <span>Open External</span>
                    <ExternalLink className="size-3.5" />
                  </a>
                )}
              </div>

              <div className="flex-1 p-2 bg-slate-950 flex items-center justify-center overflow-auto relative">
                {activeDocUrl ? (
                  activeDocUrl.toLowerCase().includes(".pdf") ? (
                    <iframe
                      src={`${activeDocUrl}#toolbar=0`}
                      className="w-full h-full rounded-md border-0"
                      title="Document preview"
                    />
                  ) : (
                    <Image
                      src={activeDocUrl}
                      alt="Uploaded proof"
                      fill
                      unoptimized
                      className="object-contain rounded-md"
                    />
                  )
                ) : (
                  <div className="flex flex-col items-center justify-center p-6 text-center space-y-2">
                    <AlertTriangle className="size-8 text-amber-400/80" />
                    <p className="text-sm font-semibold text-slate-300">
                      {rawDocUrl ? "Document preview unavailable" : "No document attached"}
                    </p>
                    <p className="text-xs text-slate-500 max-w-xs">
                      {rawDocUrl
                        ? "The document link is invalid or could not be found on storage."
                        : "The scholar has not submitted a document for this section yet."}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Right: Audit Panel */}
            <div className="lg:col-span-6 flex flex-col h-full overflow-hidden p-5 space-y-4 bg-white">
              {/* Metric Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 shrink-0">
                <div className="bg-teal-50/70 border border-teal-100 p-2.5 rounded-xl text-center">
                  <span className="text-[10px] uppercase font-bold text-teal-700 block">Total Units</span>
                  <span className="text-base font-black text-[#0a4f42]">
                    {Number(enrollment.total_units).toFixed(1)}
                  </span>
                </div>

                <div className="bg-emerald-50/70 border border-emerald-100 p-2.5 rounded-xl text-center">
                  <span className="text-[10px] uppercase font-bold text-emerald-700 block">Tuition Due</span>
                  <span className="text-base font-black text-emerald-900">{formatCurrency(approvedAmount)}</span>
                </div>

                <div className="bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-center">
                  <span className="text-[10px] uppercase font-bold text-slate-600 block">Subjects</span>
                  <span className="text-base font-black text-slate-800">
                    {enrollment.enrolled_subjects?.length || 0}
                  </span>
                </div>

                <div className="bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-center">
                  <span className="text-[10px] uppercase font-bold text-slate-600 block">Status</span>
                  <span className="text-xs font-black text-slate-800 block mt-1">{enrollment.status}</span>
                </div>
              </div>

              {/* Advisory Flags */}
              {enrollment.audit_flags && enrollment.audit_flags.length > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 space-y-1 shrink-0">
                  <span className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                    <AlertTriangle className="size-3.5 text-amber-600" />
                    Automated System Flags:
                  </span>
                  {enrollment.audit_flags.map((flag) => (
                    <p key={flag} className="text-xs text-amber-800 pl-5">
                      • {flag.replace(/_/g, " ")}
                    </p>
                  ))}
                </div>
              )}

              {/* Subjects Section - Fills available vertical space */}
              <div className="flex-1 min-h-0 flex flex-col">
                <h4 className="text-xs font-bold text-slate-900 mb-2 flex items-center gap-1.5 shrink-0">
                  <BookOpen className="size-3.5 text-[#0a4f42]" />
                  Enrolled Subjects & Prerequisite Check
                </h4>
                <div className="flex-1 min-h-0 overflow-y-auto border border-slate-200 rounded-xl text-xs">
                  <table className="w-full text-left border-collapse">
                    <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold text-[10px] uppercase z-10">
                      <tr>
                        <th className="p-2.5">Code</th>
                        <th className="p-2.5">Title</th>
                        <th className="p-2.5 text-center">Units</th>
                        <th className="p-2.5">Audit Check</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(enrollment.enrolled_subjects || []).map((sub, i) => {
                        const rowKey = sub.curriculum_subject_id
                          ? `drawer-sub-${sub.curriculum_subject_id}`
                          : `drawer-code-${sub.subject_code}-${i}`;
                        return (
                          <tr key={rowKey} className="hover:bg-slate-50/50">
                            <td className="p-2.5 font-bold text-slate-900">{sub.subject_code}</td>
                            <td className="p-2.5 text-slate-700 font-medium">{sub.descriptive_title}</td>
                            <td className="p-2.5 text-center font-bold text-slate-800">
                              {Number(sub.units).toFixed(1)}
                            </td>
                            <td className="p-2.5">
                              {sub.status === "MISSING_PREREQUISITE" ? (
                                <Badge className="bg-amber-50 text-amber-800 border-amber-200 text-[10px]">
                                  Prereq Unmet
                                </Badge>
                              ) : sub.status === "OFF_TRACK" ? (
                                <Badge className="bg-rose-50 text-rose-800 border-rose-200 text-[10px]">
                                  Off-Track
                                </Badge>
                              ) : (
                                <Badge className="bg-emerald-50 text-emerald-800 border-emerald-200 text-[10px]">
                                  On-Track
                                </Badge>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Action Buttons or Status Banner */}
              {enrollment.status === "APPROVED" || enrollment.status === "COMPLETED" ? (
                (() => {
                  const disbStatus = enrollment.disbursement?.status;
                  const title =
                    enrollment.status === "COMPLETED"
                      ? "Enrollment Completed"
                      : disbStatus === "SETTLED"
                        ? `Tuition Settled & Verified (${formatCurrency(Number(enrollment.disbursement?.amount ?? enrollment.total_assessment))})`
                        : disbStatus === "OR_SUBMITTED"
                          ? "Official Receipt Submitted"
                          : disbStatus === "CHECK_ISSUED"
                            ? `Check #${enrollment.disbursement?.check_number || "—"} Issued`
                            : disbStatus === "AUTHORIZED" || disbStatus === "RELEASED" || disbStatus === "CLAIMED"
                              ? "Disbursement Authorized"
                              : "Endorsed to Grantor";
                  const subtitle =
                    enrollment.status === "COMPLETED" || disbStatus === "SETTLED"
                      ? "This enrollment and tuition disbursement have been fully processed and settled."
                      : disbStatus === "OR_SUBMITTED"
                        ? "The official receipt has been uploaded and is awaiting verification."
                        : disbStatus === "CHECK_ISSUED"
                          ? "A check has been issued for this enrollment and is awaiting remittance."
                          : disbStatus === "AUTHORIZED" || disbStatus === "RELEASED" || disbStatus === "CLAIMED"
                            ? "The Grantor has authorized disbursement for this enrollment."
                            : "This enrollment was approved by the coordinator and endorsed to the Grantor.";

                  return (
                    <div className="pt-3 border-t border-slate-200 mt-auto flex items-center justify-between gap-3 shrink-0">
                      <div className="flex items-center gap-2.5 text-xs text-emerald-800 bg-emerald-50/90 border border-emerald-200 rounded-xl px-4 py-2.5 w-full shadow-2xs">
                        <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
                        <div>
                          <span className="font-bold">{title}</span>
                          <p className="text-[11px] text-emerald-700 mt-0.5">{subtitle}</p>
                        </div>
                      </div>
                    </div>
                  );
                })()
              ) : enrollment.status === "VERIFIED" ? (
                <div className="pt-3 border-t border-slate-200 mt-auto flex items-center justify-between gap-3 shrink-0 flex-wrap">
                  <div className="flex items-center gap-2.5 text-xs text-indigo-900 bg-indigo-50/90 border border-indigo-200 rounded-xl px-4 py-2.5 flex-1 min-w-[220px] shadow-2xs">
                    <CheckCircle2 className="size-4 text-indigo-600 shrink-0" />
                    <div>
                      <span className="font-bold">
                        Documents Verified — Ready for Grantor Endorsement
                        {enrollment.total_assessment !== null
                          ? ` (${formatCurrency(Number(enrollment.total_assessment))})`
                          : ""}
                      </span>
                      <p className="text-[11px] text-indigo-700 mt-0.5">
                        Endorse together in batch from the Deadlines page, or endorse this scholar now.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={isSubmitting}
                      onClick={() => {
                        setCoordinatorNotes("");
                        setRequestChangesOpen(true);
                      }}
                      className="h-9.5 rounded-xl border-amber-300 bg-amber-50/60 hover:bg-amber-100 text-amber-900 text-xs font-semibold px-3.5"
                    >
                      Request Correction
                    </Button>
                    <Button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleApprove}
                      className="h-9.5 rounded-xl bg-[#0a4f42] hover:bg-[#083c32] text-white text-xs font-bold px-4 gap-2 shadow-xs"
                    >
                      <CheckCircle2 className="size-4" />
                      <span>Endorse to Grantor Now</span>
                    </Button>
                  </div>
                </div>
              ) : enrollment.status === "REJECTED" ? (
                <div className="pt-3 border-t border-slate-200 mt-auto flex items-center justify-between gap-3 shrink-0">
                  <div className="flex items-center gap-2.5 text-xs text-rose-800 bg-rose-50/90 border border-rose-200 rounded-xl px-4 py-2.5 w-full shadow-2xs">
                    <X className="size-4 text-rose-600 shrink-0" />
                    <div>
                      <span className="font-bold">Enrollment Rejected</span>
                      {enrollment.coordinator_notes && (
                        <p className="text-[11px] text-rose-700 mt-0.5">{enrollment.coordinator_notes}</p>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="pt-3 border-t border-slate-200 mt-auto flex items-center justify-between gap-2.5 shrink-0 flex-wrap">
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={isSubmitting}
                      onClick={() => {
                        setCoordinatorNotes("");
                        setRejectOpen(true);
                      }}
                      className="h-9.5 rounded-xl border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800 text-xs font-semibold px-3.5"
                    >
                      Reject
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={isSubmitting}
                      onClick={() => {
                        setCoordinatorNotes("");
                        setRequestChangesOpen(true);
                      }}
                      className="h-9.5 rounded-xl border-amber-300 bg-amber-50/60 hover:bg-amber-100 text-amber-900 text-xs font-semibold px-3.5"
                    >
                      Request Correction
                    </Button>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={isSubmitting}
                      onClick={handleApprove}
                      className="h-9.5 rounded-xl border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold px-3.5"
                    >
                      <span>Verify &amp; Endorse Now</span>
                    </Button>
                    <Button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleVerify}
                      className="h-9.5 rounded-xl bg-[#0a4f42] hover:bg-[#083c32] text-white text-xs font-bold px-5 gap-2 shadow-xs"
                    >
                      <CheckCircle2 className="size-4" />
                      <span>Verify (Ready to Endorse)</span>
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Dedicated Dialog for Requesting Changes */}
        <EnrollmentRequestChangesDialog
          open={requestChangesOpen}
          onOpenChange={setRequestChangesOpen}
          notes={coordinatorNotes}
          onNotesChange={setCoordinatorNotes}
          onConfirm={handleRequestChanges}
          isSubmitting={isSubmitting}
        />

        {/* Dedicated Alert Dialog for Rejecting */}
        <EnrollmentRejectDialog
          open={rejectOpen}
          onOpenChange={setRejectOpen}
          notes={coordinatorNotes}
          onNotesChange={setCoordinatorNotes}
          onConfirm={handleReject}
          isSubmitting={isSubmitting}
        />
      </div>
    </div>
  );
}
