import { cn } from "cn";
import { CircleAlert, CircleCheck, TriangleAlert } from "lucide-react";

const LOOKS = {
  warning: { icon: TriangleAlert, className: "border-warning-border bg-warning text-warning-foreground" },
  error: { icon: CircleAlert, className: "border-destructive/30 bg-destructive/5 text-destructive" },
  success: { icon: CircleCheck, className: "bg-card text-foreground" },
};

export function Notice({ kind, className, children }: { kind: keyof typeof LOOKS; className?: string; children: React.ReactNode }) {
  const { icon: Icon, className: look } = LOOKS[kind];
  return (
    <div role={kind === "error" ? "alert" : "status"} className={cn("flex gap-2.5 rounded-md border px-3 py-2.5 text-sm", look, className)}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0 wrap-anywhere">{children}</div>
    </div>
  );
}
