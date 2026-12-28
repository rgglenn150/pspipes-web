import { useId } from "react";
import { Field } from "@/shop/components/field";

type DurationProps = { label: string; hours: string; minutes: string; error?: string; className?: string; onChange: (hours: string, minutes: string) => void; onLeave: () => void };

/** Hours and minutes side by side. The error waits until the owner leaves both boxes. */
export function Duration({ label, hours, minutes, error, className, onChange, onLeave }: DurationProps) {
  const id = useId();
  return (
    <div
      role="group" aria-labelledby={id} aria-describedby={error && `${id}-error`} className={className}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) onLeave(); }}
    >
      <p id={id} className="mb-1.5 text-sm leading-none font-medium">{label}</p>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Hours" hideLabel inputMode="numeric" suffix="h" placeholder="0" value={hours} onValueChange={(value) => onChange(value, minutes)} aria-invalid={error ? true : undefined} />
        <Field label="Minutes" hideLabel inputMode="numeric" suffix="min" placeholder="0" value={minutes} onValueChange={(value) => onChange(hours, value)} aria-invalid={error ? true : undefined} />
      </div>
      {error && <p id={`${id}-error`} className="mt-1.5 text-sm text-destructive">{error}</p>}
    </div>
  );
}
