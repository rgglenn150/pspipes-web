import { cn } from "cn";
import { Badge } from "@/shop/components/ui/badge";

/** One color per filament family, so the types are distinguishable at a glance. */
const FAMILIES: [RegExp, string, string][] = [
  [/^pla/i, "PLA", "#f59e0b"],
  [/^petg/i, "PETG", "#3b82f6"],
  [/^abs/i, "ABS", "#64748b"],
  [/^asa/i, "ASA", "#8b5cf6"],
  [/^tpu/i, "TPU", "#22c55e"],
  [/^pc\b/i, "PC", "#ef4444"],
  [/^(pa\b|nylon)/i, "PA", "#eab308"],
  [/^pva/i, "PVA", "#06b6d4"],
  [/^hips/i, "HIPS", "#f97316"],
  [/^peek|pekk/i, "PEEK", "#84cc16"],
  [/^pet\b/i, "PET", "#38bdf8"],
  [/^resin/i, "Resin", "#ec4899"],
];

const OTHER = { label: "Other", color: "#94a3b8" };

export function filamentType(material: string): { label: string; color: string } {
  const found = FAMILIES.find(([pattern]) => pattern.test(material.trim()));
  return found ? { label: found[1], color: found[2] } : OTHER;
}

/** The common filament color names, for spools that have no picked hex yet. */
const NAME_COLORS: Record<string, string> = {
  black: "#27272a", white: "#f4f4f5", gray: "#9ca3af", grey: "#9ca3af", silver: "#cbd5e1",
  red: "#dc2626", crimson: "#be123c", orange: "#ea580c", amber: "#f59e0b", yellow: "#eab308",
  lime: "#84cc16", green: "#16a34a", mint: "#6ee7b7", teal: "#0d9488", cyan: "#06b6d4",
  sky: "#38bdf8", blue: "#2563eb", navy: "#1e40af", indigo: "#4f46e5", violet: "#7c3aed",
  purple: "#9333ea", magenta: "#d946ef", pink: "#ec4899", rose: "#f43f5e", brown: "#78350f",
  tan: "#c2a06b", beige: "#d6c7a1", cream: "#f5ecd7", gold: "#d4a017", copper: "#b87333",
  bronze: "#a05e2c", olive: "#4d7c0f", maroon: "#7f1d1d", clear: "#e2e8f0", transparent: "#bae6fd",
  glow: "#a7f3d0", silk: "#e2e8f0", wood: "#a3714b", marble: "#e5e7eb",
};

/** Best-effort swatch for a spool: the picked hex, else a guess from the color name. */
export function swatchHex(spool: { color: string; colorHex?: string | null }): string {
  if (spool.colorHex) return spool.colorHex;
  const words = spool.color.toLowerCase().split(/[^a-z]+/);
  const found = words.find((word) => word in NAME_COLORS);
  return found ? NAME_COLORS[found] : "#94a3b8";
}

export function ColorSwatch({ hex, className }: { hex: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("inline-block size-3.5 shrink-0 rounded-full border border-foreground/25", className)}
      style={{ backgroundColor: hex }}
    />
  );
}

function TypeDot({ color }: { color: string }) {
  return <span aria-hidden className="inline-block size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />;
}

export function MaterialBadge({ material }: { material: string }) {
  const type = filamentType(material);
  return (
    <Badge variant="outline" className="gap-1.5 border-foreground/15 px-1.5 py-0">
      <TypeDot color={type.color} />
      {type.label}
    </Badge>
  );
}

/** What the dot colors in the type badges mean. */
export function TypeLegend() {
  const types = [...FAMILIES.map(([, label, color]) => ({ label, color })), OTHER];
  return (
    <section aria-label="Filament types" className="grid gap-2 border-t pt-4 text-sm text-muted-foreground">
      <h2 className="font-medium text-foreground">Filament types</h2>
      <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
        {types.map(({ label, color }) => (
          <li key={label} className="flex items-center gap-1.5"><TypeDot color={color} />{label}</li>
        ))}
      </ul>
    </section>
  );
}
