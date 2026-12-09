import type { ReactNode } from "react";
import { Alert } from "@/components/ui";

export function LegalPage({ title, draft, children }: { title: string; draft: string; children: ReactNode }) {
  return (
    <div className="rail rounded-2xl bg-card/90 p-6 sm:p-8">
      <h1 className="font-display text-2xl font-semibold">{title}</h1>
      <Alert tone="warning" className="mt-4">
        {draft}
      </Alert>
      <div className="mt-6 space-y-4 text-sm leading-relaxed text-foreground/85 [&_h2]:mt-6 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-foreground [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
        {children}
      </div>
    </div>
  );
}
