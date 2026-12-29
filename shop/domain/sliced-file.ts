/**
 * What Bambu Studio worked out for a sliced file. Weights are in 0.0001 g and times in seconds,
 * so nothing is rounded before it is divided by the number of pieces.
 */
export type SlicedFilament = { material: string; color: string; weight: number };
export type SlicedPlate = { plate: number; seconds: number; objects: number; filaments: SlicedFilament[] };
export type SlicedFile = { name: string; plates: SlicedPlate[] };
export type Refusal = "shape_only" | "not_sliced" | "other_slicer" | "unreadable" | "old_browser";

const ENTITIES: Record<string, string> = { lt: "<", gt: ">", quot: '"', apos: "'", amp: "&" };
const attributes = (tag: string) =>
  Object.fromEntries([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, key, value]) => [key, value!.replace(/&(lt|gt|quot|apos|amp);/g, (_, name: string) => ENTITIES[name]!)]));
const tags = (xml: string, name: string): Record<string, string | undefined>[] => [...xml.matchAll(new RegExp(`<${name}\\s([^>]*)>`, "g"))].map(([, inside]) => attributes(inside!));

/** 0 when it isn't a weight. */
function weightOf(grams = "") {
  const match = /^(\d{1,6})(?:\.(\d{1,6}))?$/.exec(grams.trim());
  if (!match) return 0;
  const decimals = match[2] ?? "";
  return Number(match[1]) * 10_000 + Number(decimals.padEnd(4, "0").slice(0, 4)) + (/[1-9]/.test(decimals.slice(4)) ? 1 : 0);
}

const complete = ({ plate, seconds, filaments }: SlicedPlate) => plate > 0 && seconds > 0 && filaments.length > 0 && filaments.every((f) => f.weight > 0 && f.material !== "");

/** The list of plates inside a `.gcode.3mf`. */
export function readPlates(xml: string): SlicedPlate[] | Refusal {
  const plates = [...xml.matchAll(/<plate>([\s\S]*?)<\/plate>/g)].map(([, inside]) => {
    const about = Object.fromEntries(tags(inside!, "metadata").map(({ key, value }) => [key, value]));
    return {
      plate: Number(about.index),
      seconds: /^\d{1,8}(\.\d+)?$/.test(about.prediction ?? "") ? Math.ceil(Number(about.prediction)) : 0,
      objects: tags(inside!, "object").length,
      filaments: tags(inside!, "filament").map((f) => ({ material: f.type ?? "", color: f.color ?? "", weight: weightOf(f.used_g) })),
    };
  });
  if (plates.length === 0) return "not_sliced";
  return plates.every(complete) ? plates : "unreadable";
}

const SECONDS: Record<string, number> = { d: 86_400, h: 3_600, m: 60, s: 1 };

/** The beginning of a plain `.gcode`: its header, then the settings it was sliced with. */
export function readGcode(start: string): SlicedPlate[] | Refusal {
  if (!/^; BambuStudio /m.test(start)) return "other_slicer";
  const find = (line: RegExp) => line.exec(start)?.[1]?.trim() ?? "";
  const time = find(/^;.*total estimated time: ((?:\d{1,6}[dhms] ?)+)\s*$/m);
  const weights = find(/^; total filament weight \[g\] : (.*)$/m).split(",");
  // Only the filaments that are used have a weight. These numbers say which ones they are.
  const used = find(/^; filament: ([\d, ]+)\s*$/m).split(",").map(Number);
  const materials = find(/^; filament_type = (.*)$/m).split(";"), colors = find(/^; filament_colour = (.*)$/m).split(";");
  if (weights.length !== used.length) return "unreadable";
  const plate = {
    plate: 1,
    seconds: [...time.matchAll(/(\d+)([dhms])/g)].reduce((sum, [, count, unit]) => sum + Number(count) * SECONDS[unit!]!, 0),
    objects: 1,
    filaments: used.map((number, i) => ({ material: materials[number - 1]?.trim() ?? "", color: colors[number - 1]?.trim() ?? "", weight: weightOf(weights[i]) })),
  };
  return complete(plate) ? [plate] : "unreadable";
}

/** The chosen plates together. The same material and color on two plates is one filament. */
export function totalOf(plates: readonly SlicedPlate[], chosen: readonly number[]) {
  const filaments = new Map<string, SlicedFilament>();
  const used = plates.filter((p) => chosen.includes(p.plate));
  for (const f of used.flatMap((p) => p.filaments)) {
    const slot = `${f.material} ${f.color}`;
    filaments.set(slot, { ...f, weight: f.weight + (filaments.get(slot)?.weight ?? 0) });
  }
  return { seconds: used.reduce((sum, p) => sum + p.seconds, 0), objects: used.reduce((sum, p) => sum + p.objects, 0), filaments: [...filaments.values()] };
}

/** For quotes: one piece's part in 0.01 g and minutes, always rounded up. */
export const perPiece = {
  grams: (weight: number, pieces: number) => Math.ceil(weight / (100 * pieces)),
  minutes: (seconds: number, pieces: number) => Math.ceil(seconds / (60 * pieces)),
};
/** For the print log: the nearest 0.01 g and minute. */
export const printed = {
  grams: (weight: number) => Math.max(1, Math.floor((weight + 50) / 100)),
  minutes: (seconds: number) => Math.max(1, Math.floor((seconds + 30) / 60)),
};

export const titleFrom = (name: string) => name.replace(/((\.gcode)?\.3mf|\.gcode)$/i, "").trim();

/** "PLA" fits "PLA Basic" and "PLA+", but not "PLA-CF". */
function fits(label: string, material: string) {
  const start = material.toUpperCase();
  return label.toUpperCase().startsWith(start) && !/[\w-]/.test(label[start.length] ?? "");
}

/** Keeps the picked spool if it fits, picks the only one that does, and otherwise leaves it open. */
export function spoolFor(material: string, spools: readonly { id: number; label: string; archived: boolean }[], picked: string): string {
  const fitting = spools.filter((s) => fits(s.label, material));
  if (fitting.some((s) => String(s.id) === picked)) return picked;
  const inUse = fitting.filter((s) => !s.archived);
  return inUse.length === 1 ? String(inUse[0]!.id) : "";
}
