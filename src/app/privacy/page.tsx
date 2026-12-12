import type { Metadata } from "next";
import { LegalPageShell } from "@/components/LegalPageShell";

export const metadata: Metadata = {
  title: "Privacy Policy | ViaScholar",
  description:
    "How ViaScholar collects, uses, protects, and manages personal and academic data for the CRDC Private Scholarship Program.",
};

export default function PrivacyPolicyPage() {
  return (
    <LegalPageShell
      active="privacy"
      title="Privacy Policy"
      subtitle="How ViaScholar collects, protects, and processes your personal and academic information."
    >
      <section className="space-y-2">
        <h2 className="text-base font-bold text-navy sm:text-lg">1. Overview &amp; Data Privacy Compliance</h2>
        <p>
          ViaScholar is the web-based scholarship management portal for the CRDC Private Scholarship Program (Francisco
          &amp; Laureanne Lorenzo Scholarship Program). We are committed to safeguarding personal and academic data in
          accordance with the Philippine Data Privacy Act of 2012 (Republic Act No. 10173) and its implementing rules.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-navy sm:text-lg">2. Information We Collect</h2>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong className="text-navy">Account &amp; Profile Details:</strong> Full name, gender, email address,
            mobile phone number, residential and campus addresses, university student number, school, degree program,
            year level, and profile images.
          </li>
          <li>
            <strong className="text-navy">Partner-Employee Affiliation:</strong> The name of your related CRDC
            employee used to verify program eligibility.
          </li>
          <li>
            <strong className="text-navy">Academic &amp; Financial Documents:</strong> Uploaded Senior High School
            Form 138 / Form 9 (SF9), College Transcripts of Records (TOR), degree prospectuses, Certificates of
            Registration (COR), Statements of Account (SOA), Official Receipts (OR), and grade reports.
          </li>
          <li>
            <strong className="text-navy">Digital Signatures &amp; Audit Records:</strong> Digital signature images,
            signed PDF contracts, SHA-256 document integrity checksums, IP addresses, browser user-agent strings, and
            timestamps captured during contract execution and security events.
          </li>
          <li>
            <strong className="text-navy">Communications &amp; Scheduling:</strong> Messages exchanged with
            coordinators, forum posts, and interview/consultation schedules.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-navy sm:text-lg">3. How We Use Your Information</h2>
        <p>Your information is processed solely to administer the scholarship lifecycle, including:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Verifying applicant identity, eligibility, and academic standing.</li>
          <li>
            Performing automated document inspection and AI-assisted OCR extraction of grades and course checklists,
            always subject to your confirmation and staff verification.
          </li>
          <li>Scheduling applicant interviews and scholar consultations.</li>
          <li>Generating, executing, and verifying digital scholarship contracts and grant disbursements.</li>
          <li>Sending essential account verification codes (Email/SMS OTP), deadline reminders, and status alerts.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-navy sm:text-lg">4. Google API Services &amp; Third-Party Providers</h2>
        <p>
          When you sign in with Google, ViaScholar accesses only your basic Google profile information (name, email
          address, and profile picture) to authenticate your account. Our backend also integrates with Google Calendar
          and Google Meet solely to create, update, or cancel official scholarship interview events and generate Google
          Meet links for scheduled participants.
        </p>
        <p>
          ViaScholar&apos;s use and transfer of information received from Google APIs adheres to the{" "}
          <strong className="text-navy">Google API Services User Data Policy</strong>, including the Limited Use
          requirements. We never sell personal data or use Google user data for advertising. Trusted infrastructure
          providers (such as cloud document storage, OCR parsing, and transactional email/SMS delivery services) are
          used strictly to operate the portal.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-navy sm:text-lg">5. Data Security &amp; Retention</h2>
        <p>
          We protect your data using bcrypt password hashing, HTTP-only authenticated session cookies, Multi-Factor
          Authentication (Email OTP, SMS OTP, or Authenticator App), role-based access control, and SHA-256 checksum
          verification for executed contracts. Academic and financial records are retained for active scholarship
          administration and archived upon graduation or program completion for institutional auditing.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-navy sm:text-lg">6. Your Data Privacy Rights</h2>
        <p>
          Under Republic Act No. 10173, you have the right to be informed, access your personal data, request correction
          of inaccurate profile or academic records, and request account deactivation or data inquiries through the
          scholarship office.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-navy sm:text-lg">7. Contact Information</h2>
        <p>
          For privacy questions or data requests, contact the CRDC Private Scholarship Program office at{" "}
          <strong className="text-navy">gdacaac.plf@gmail.com</strong>, call{" "}
          <strong className="text-navy">(082) 555 0142</strong>, or visit{" "}
          <strong className="text-navy">2F Matina Pavilion Bldg, Davao City</strong>.
        </p>
      </section>
    </LegalPageShell>
  );
}
