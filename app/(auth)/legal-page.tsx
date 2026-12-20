import type { ReactNode } from "react";
import { BackButton } from "@/components/back-button";
import { Alert } from "@/components/ui";
import type { AppSettings } from "@/lib/settings";

export function LegalPage({
  title,
  draft,
  note,
  updated,
  back,
  children,
}: {
  title: string;
  /** Entwurfshinweis, solange die Betreiberangaben unvollständig sind. */
  draft?: string | null;
  /** Hinweis oben, z. B. dass nur die deutsche Fassung verbindlich ist. */
  note?: string | null;
  updated?: string;
  /** Beschriftung des Zurück-Buttons. */
  back?: string;
  children: ReactNode;
}) {
  return (
    <div className="rail rounded-2xl bg-card/90 p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-semibold">{title}</h1>
        {back ? <BackButton label={back} /> : null}
      </div>
      {draft ? (
        <Alert tone="warning" className="mt-4">
          {draft}
        </Alert>
      ) : null}
      {note ? <p className="mt-3 text-xs text-muted-foreground">{note}</p> : null}
      <div className="mt-6 space-y-4 text-sm leading-relaxed text-foreground/85 [&_a]:text-primary [&_a]:underline-offset-2 hover:[&_a]:underline [&_h2]:mt-6 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-foreground [&_h3]:mt-4 [&_h3]:font-semibold [&_h3]:text-foreground [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
        {children}
      </div>
      {updated ? <p className="mt-8 text-xs text-muted-foreground">{updated}</p> : null}
    </div>
  );
}

/** Anschrift und Kontakt des Betreibers; fehlende Angaben als Platzhalter. */
export function OperatorAddress({ s, missing, labels }: { s: AppSettings; missing: string; labels: { email: string; phone: string } }) {
  const v = (x: string | null) => x || missing;
  return (
    <p>
      {v(s.operator_name)}
      <br />
      {v(s.operator_street)}
      <br />
      {v(s.operator_city)}
      <br />
      {labels.email}: {s.operator_email ? <a href={`mailto:${s.operator_email}`}>{s.operator_email}</a> : missing}
      {s.operator_phone ? (
        <>
          <br />
          {labels.phone}: {s.operator_phone}
        </>
      ) : null}
    </p>
  );
}
