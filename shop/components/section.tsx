import { cn } from "cn";
import { useId } from "react";

/** A titled group of fields or facts. */
export function Section({ title, description, className, children }: { title: string; description?: React.ReactNode; className?: string; children: React.ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={cn("grid content-start gap-4 rounded-lg border bg-card p-4 md:p-5", className)}>
      <div className="grid gap-1">
        <h2 id={id} className="font-medium">{title}</h2>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}
