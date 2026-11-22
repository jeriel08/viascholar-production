"use client";

import { PageHeader } from "@/components/PageHeader";
import { DeadlinesWorkspace } from "./components/DeadlinesWorkspace";

export default function DeadlinesPage() {
  return (
    <div className="min-h-full bg-[#FAF8F5]">
      <PageHeader
        title="Submission Deadlines"
        subtitle="Select a deadline to inspect its details, view covered scholars, and follow up on missing requirements"
      />
      <DeadlinesWorkspace />
    </div>
  );
}
