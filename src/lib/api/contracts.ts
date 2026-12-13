import { apiDelete, apiGet, apiPatch, apiPost, apiPut } from "../api";

const B = "/api/proxy/contracts";

export type ContractStatus = "PENDING" | "SIGNED" | "TERMINATED";

export interface Contract {
  contract_id: number;
  scholar_profile_id: number;
  issued_by_user_id?: number | null;
  grantor_name?: string | null;
  grantor_signature_url?: string | null;
  grantor_signed_at?: string | null;
  contract_number: string;
  // Unsigned draft PDF (present while PENDING).
  document_url?: string | null;
  signed_document_url?: string | null;
  signature_url?: string | null;
  certificate_id?: string | null;
  status: ContractStatus;
  effective_date?: string | null;
  expiry_date?: string | null;
  signed_at?: string | null;
}

export interface GrantorSignatureProfile {
  grantor_name: string;
  signature_url: string | null;
}

export function getMyGrantorSignature() {
  return apiGet<GrantorSignatureProfile>(`${B}/grantor-signature/me`, { cache: "no-store" });
}

export function saveMyGrantorSignature(data: { signature_base64?: string; signature_file?: File }) {
  if (data.signature_file) {
    const form = new FormData();
    form.append("signature", data.signature_file);
    return apiPut<GrantorSignatureProfile>(`${B}/grantor-signature/me`, form);
  }
  return apiPut<GrantorSignatureProfile>(`${B}/grantor-signature/me`, {
    signature_base64: data.signature_base64,
  });
}

export function deleteMyGrantorSignature() {
  return apiDelete<GrantorSignatureProfile>(`${B}/grantor-signature/me`);
}

export function createContract(data: {
  scholar_profile_id: number;
  contract_number: string;
  effective_date?: string;
  expiry_date?: string;
  grantor_signature_base64?: string;
  grantor_signature_file?: File;
  use_saved_signature?: boolean;
  save_signature?: boolean;
}) {
  if (data.grantor_signature_file) {
    const form = new FormData();
    form.append("scholar_profile_id", String(data.scholar_profile_id));
    form.append("contract_number", data.contract_number);
    if (data.effective_date) form.append("effective_date", data.effective_date);
    if (data.expiry_date) form.append("expiry_date", data.expiry_date);
    if (data.use_saved_signature !== undefined) {
      form.append("use_saved_signature", String(data.use_saved_signature));
    }
    if (data.save_signature !== undefined) {
      form.append("save_signature", String(data.save_signature));
    }
    form.append("signature", data.grantor_signature_file);
    return apiPost<Contract>(B, form);
  }

  return apiPost<Contract>(B, {
    scholar_profile_id: data.scholar_profile_id,
    contract_number: data.contract_number,
    effective_date: data.effective_date,
    expiry_date: data.expiry_date,
    grantor_signature_base64: data.grantor_signature_base64,
    use_saved_signature: data.use_saved_signature,
    save_signature: data.save_signature,
  });
}

export function getMyContracts() {
  return apiGet<Contract[]>(`${B}/me`);
}

export function verifyContract(certificateId: string) {
  return apiGet<Contract>(`${B}/verify/${certificateId}`);
}

export function listContracts(params?: { status?: ContractStatus }) {
  const qs = new URLSearchParams();
  if (params?.status) qs.set("status", params.status);
  const query = qs.toString();
  return apiGet<Contract[]>(`${B}${query ? `?${query}` : ""}`);
}

export function requestContractChanges(id: number, reason: string) {
  return apiPost<Contract>(`${B}/${id}/request-changes`, { reason });
}

export function previewSignedContract(id: number, data: { signature_base64?: string; signature_file?: File }) {
  if (data.signature_file) {
    const form = new FormData();
    form.append("signature", data.signature_file);
    return apiPost<{ preview_pdf_base64: string; contract_number: string }>(`${B}/${id}/preview-signed`, form);
  }
  return apiPost<{ preview_pdf_base64: string; contract_number: string }>(`${B}/${id}/preview-signed`, {
    signature_base64: data.signature_base64,
  });
}

export function signContract(id: number, data: { signature_base64?: string; signature_file?: File }) {
  if (data.signature_file) {
    const form = new FormData();
    form.append("signature", data.signature_file);
    return apiPatch<Contract>(`${B}/${id}/sign`, form);
  }
  return apiPatch<Contract>(`${B}/${id}/sign`, {
    signature_base64: data.signature_base64,
  });
}
