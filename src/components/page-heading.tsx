import type { ReactNode } from "react";

export function PageHeading({
  kicker,
  title,
  description,
  actions,
}: {
  kicker: string;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <p className="mb-2.5 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          {kicker}
        </p>
        <h1 className="font-heading text-3xl font-bold tracking-[-0.03em] md:text-4xl">
          {title}
        </h1>
        {description ? (
          <div className="mt-1 text-sm text-muted-foreground">{description}</div>
        ) : null}
      </div>
      {actions}
    </header>
  );
}
