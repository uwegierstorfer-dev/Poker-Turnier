import type { ReactNode } from "react";

export function AuthCard({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="rail rounded-2xl bg-card/90 p-6 backdrop-blur sm:p-8">
      <h1 className="font-display text-2xl font-semibold text-foreground">{title}</h1>
      {subtitle ? <p className="mt-1.5 text-sm text-muted-foreground">{subtitle}</p> : null}
      <div className="mt-6">{children}</div>
      {footer ? <div className="mt-6 border-t border-border pt-4 text-center text-sm text-muted-foreground">{footer}</div> : null}
    </div>
  );
}
