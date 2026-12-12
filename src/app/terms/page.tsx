import type { Metadata } from "next";
import { LegalPageShell } from "@/components/LegalPageShell";

export const metadata: Metadata = {
  title: "Terms of Service | ViaScholar",
  description: "Terms and conditions governing the use of the ViaScholar scholarship management portal.",
};

export default function TermsOfServicePage() {
  return (
    <LegalPageShell
      active="terms"
      title="Terms of Service"
      subtitle="Terms and conditions governing your access to and use of the ViaScholar portal."
    >
      <section className="space-y-2">
        <h2 className="text-base font-bold text-navy sm:text-lg">1. Acceptance of Terms</h2>
        <p>
          By creating an account or accessing ViaScholar, you agree to comply with these Terms of Service and all
          scholarship policies established by the CRDC Private Scholarship Program (Francisco &amp; Laureanne Lorenzo
          Scholarship Program). If you do not agree, do not use the portal.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-navy sm:text-lg">2. Account Registration &amp; Security</h2>
        <p>
          You must provide accurate, complete personal information during registration and keep your login credentials
          and Multi-Factor Authentication (MFA) devices secure. Accounts are strictly personal and may not be shared or
          transferred to another individual.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-navy sm:text-lg">3. Eligibility &amp; Document Integrity</h2>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            Scholarship eligibility is subject to CRDC program rules, including the one-scholar-per-partner-employee
            policy.
          </li>
          <li>
            All uploaded documents (Form 138 / Form 9, TOR, prospectus, COR, SOA, Official Receipts, and grade slips)
            must be authentic, legible, and officially issued under your registered name.
          </li>
          <li>
            Submitting altered, tampered, or falsified documents—whether detected through automated file forensics, AI
            verification, or staff review—may result in immediate disqualification, contract termination, or account
            suspension.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-navy sm:text-lg">4. Interviews &amp; Digital Scholarship Contracts</h2>
        <p>
          Qualified applicants may be invited to scheduled Google Meet interviews. Upon approval, scholars must review
          and execute their digital Scholarship Agreement in ViaScholar. Electronic signatures, captured audit metadata,
          and SHA-256 verification certificates constitute a binding acceptance of grant terms.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-navy sm:text-lg">5. Academic Retention &amp; Disbursements</h2>
        <p>
          Scholars must maintain the program&apos;s academic retention threshold, submit semestral enrollments and
          grade reports within configured deadlines, and seek prior approval before shifting programs or transferring
          schools. Grant disbursements and tuition settlements are conditioned on verified enrollment, compliance with
          retention rules, and submission of official receipts.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-navy sm:text-lg">6. Acceptable Use &amp; Community Conduct</h2>
        <p>
          You agree to use ViaScholar&apos;s messaging and community forum respectfully and solely for legitimate
          scholarship communication. Attempting to bypass authentication, probe system endpoints, upload malicious
          files, or disrupt portal operations is strictly prohibited.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-navy sm:text-lg">7. Suspension, Archival &amp; Updates</h2>
        <p>
          The scholarship administration reserves the right to deactivate accounts or archive scholar records upon
          graduation, voluntary withdrawal, probation failure, or policy violation. These Terms may be updated as
          program policies evolve and are governed by the laws of the Republic of the Philippines.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-navy sm:text-lg">8. Contact Information</h2>
        <p>
          Questions regarding these Terms may be directed to the CRDC Private Scholarship Program at{" "}
          <strong className="text-navy">gdacaac.plf@gmail.com</strong>,{" "}
          <strong className="text-navy">(082) 555 0142</strong>, or{" "}
          <strong className="text-navy">2F Matina Pavilion Bldg, Davao City</strong>.
        </p>
      </section>
    </LegalPageShell>
  );
}
