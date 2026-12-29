import type { FilamentRowValue, SpoolChoice } from "@/shop/components/quotes/filament-rows";
import type { SupplyRow } from "@/shop/components/quotes/supply-rows";
import type { ChosenFile } from "@/shop/components/sliced-file/sliced-file-picker";
import { suggestPrint } from "@/shop/domain/prints";
import { printed, spoolFor, titleFrom, totalOf } from "@/shop/domain/sliced-file";
import { parseAmount, parseDuration, parseGrams, parseWhole, plainNumber, type Parsed, type SupplyUnit } from "@/shop/domain/units";

type Quoted = Parameters<typeof suggestPrint>[0];

/** Exactly what is typed. Reading it into numbers happens in readPrint. */
export type PrintFormValues = {
  title: string;
  printedOn: string;
  good: string;
  failed: string;
  filaments: FilamentRowValue[];
  hours: string;
  minutes: string;
  supplies: SupplyRow[];
  wentWrong: string;
};
/** The parts the owner typed over. They no longer follow the number of pieces. */
export type TypedOver = { filaments: boolean; time: boolean; supplies: boolean };

const count = (text: string) => {
  const parsed = parseWhole(text.trim() || "0");
  return parsed.ok ? parsed.value : 0;
};

/** Fills in what the quote expects for these pieces, except where the owner typed something else. The spools picked are kept. */
export function followPieces(values: PrintFormValues, quote: Quoted | null, typed: TypedOver): PrintFormValues {
  if (!quote) return values;
  const good = count(values.good), failed = count(values.failed);
  const print = suggestPrint(quote, good, failed);
  const none = good + failed === 0;
  return {
    ...values,
    ...(!typed.filaments && { filaments: values.filaments.map((row, index) => ({ ...row, grams: none ? "" : plainNumber(print.filaments[index]?.grams ?? 0, 2) })) }),
    ...(!typed.time && { hours: none ? "" : String(Math.floor(print.printMinutes / 60)), minutes: none ? "" : String(print.printMinutes % 60) }),
    ...(!typed.supplies && { supplies: print.supplies.map((s, key) => ({ key, supplyId: String(s.supplyId), amount: plainNumber(s.amount, 2) })) }),
  };
}

export function newPrintValues({ today, quote, pieces, spools }: { today: string; quote: Quoted | null; pieces: number; spools: readonly { id: number }[] }): PrintFormValues {
  const known = (id: number) => (spools.some((s) => s.id === id) ? String(id) : "");
  const only = spools.length === 1 ? String(spools[0]!.id) : "";
  const start: PrintFormValues = {
    title: "", printedOn: today, good: quote ? String(pieces) : "1", failed: "0", hours: "", minutes: "", supplies: [], wentWrong: "",
    filaments: quote ? quote.filaments.map((f, key) => ({ key, spoolId: known(f.spoolId), grams: "" })) : [{ key: 0, spoolId: only, grams: "" }],
  };
  return followPieces(start, quote, { filaments: false, time: false, supplies: false });
}

/** The whole file's grams and time. Pieces and supplies stay as they are. An order's print has no title to fill in. */
export function fillPrint(values: PrintFormValues, from: ChosenFile, spools: readonly SpoolChoice[], previous: ChosenFile | null): PrintFormValues {
  if (from.plates.length === 0) return previous?.file === from.file && previous.plates.length > 0 ? { ...values, filaments: values.filaments.map((row) => ({ ...row, grams: "" })), hours: "", minutes: "" } : values;
  const { seconds, filaments } = totalOf(from.file.plates, from.plates);
  const minutes = printed.minutes(seconds);
  const untitled = values.title.trim() === "" || (previous !== null && values.title === titleFrom(previous.file.name));
  return {
    ...values,
    title: untitled ? titleFrom(from.file.name) : values.title,
    filaments: filaments.map((f, key) => ({ key, spoolId: spoolFor(f.material, spools, values.filaments[key]?.spoolId ?? ""), grams: plainNumber(printed.grams(f.weight), 2) })),
    hours: String(Math.floor(minutes / 60)), minutes: String(minutes % 60),
  };
}

export type PrintFormResult = {
  /** Messages by the same names the server uses. */
  errors: Record<string, string>;
  good: number;
  failed: number;
  printMinutes: number;
  filaments: { spoolId: number; grams: number }[];
  supplies: { supplyId: number; amount: number }[];
};

export function readPrint(values: PrintFormValues, needsTitle: boolean, unitOf: (supplyId: number) => SupplyUnit | undefined): PrintFormResult {
  const errors: Record<string, string> = {};
  const read = (name: string, parsed: Parsed, tooSmall?: string) => {
    if (!parsed.ok) errors[name] = parsed.message;
    else if (tooSmall && parsed.value === 0) errors[name] = tooSmall;
    return parsed.ok ? parsed.value : 0;
  };
  if (needsTitle && values.title.trim() === "") errors.title = "Enter what you printed";
  if (values.printedOn === "") errors.printedOn = "Pick a date";
  const good = read("good", parseWhole(values.good.trim() || "0"));
  const failed = read("failed", parseWhole(values.failed.trim() || "0"));
  if (!errors.good && !errors.failed && good + failed === 0) errors.good = "Enter at least one good or failed piece";
  const filaments = values.filaments.map((f, index) => {
    if (f.spoolId === "") errors[`filaments.${index}.spoolId`] = "Pick a spool";
    return { spoolId: Number(f.spoolId), grams: read(`filaments.${index}.grams`, parseGrams(f.grams), "Enter more than 0 g") };
  });
  const supplies = values.supplies.map((s, index) => {
    const supplyId = Number(s.supplyId);
    if (s.supplyId === "") errors[`supplies.${index}.supplyId`] = "Pick a supply";
    return { supplyId, amount: read(`supplies.${index}.amount`, parseAmount(s.amount, unitOf(supplyId) ?? "piece"), "Enter more than 0") };
  });
  return { errors, good, failed, printMinutes: read("printMinutes", parseDuration(values.hours, values.minutes), "Enter the print time"), filaments, supplies };
}
