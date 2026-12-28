"use client";

import { cn } from "cn";
import { useId } from "react";
import { Badge } from "@/shop/components/ui/badge";
import { Input } from "@/shop/components/ui/input";
import { Label } from "@/shop/components/ui/label";

type FieldProps = Omit<React.ComponentProps<typeof Input>, "onChange" | "value"> & {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  error?: string;
  hint?: React.ReactNode;
  prefix?: string;
  suffix?: string;
  /** Shown beside the label, for example "check this". */
  mark?: string;
  /** Keeps the label for screen readers only. */
  hideLabel?: boolean;
};

/** One labelled input with its unit, hint and error. */
export function Field({ label, value, onValueChange, error, hint, prefix, suffix, mark, hideLabel, className, ...input }: FieldProps) {
  const id = useId();
  const described = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cn("grid content-start gap-1.5", className)}>
      <div className={cn("flex h-4 items-center gap-2", hideLabel && "sr-only")}>
        <Label htmlFor={id}>{label}</Label>
        {mark && <Badge variant="outline" className="border-warning-border bg-warning py-0 text-warning-foreground">{mark}</Badge>}
      </div>
      <div className="relative">
        {prefix && <span aria-hidden className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-foreground">{prefix}</span>}
        <Input
          {...input}
          id={id}
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
          aria-invalid={error ? true : input["aria-invalid"]}
          aria-describedby={described}
          autoComplete="off"
          className="bg-card tabular-nums"
          style={{ paddingLeft: prefix && `${prefix.length * 0.6 + 1.25}rem`, paddingRight: suffix && `${suffix.length * 0.5 + 1.25}rem` }}
        />
        {suffix && <span aria-hidden className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">{suffix}</span>}
      </div>
      {error && <p id={`${id}-error`} className="text-sm text-destructive">{error}</p>}
      {hint && <p id={`${id}-hint`} className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
