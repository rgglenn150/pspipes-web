import type { ChosenFile } from "@/shop/components/sliced-file/sliced-file-picker";
import type { QuoteInputs } from "@/shop/domain/pricing";
import { perPiece, spoolFor, titleFrom, totalOf } from "@/shop/domain/sliced-file";
import { parseAmount, parseDuration, parseGrams, parseMoney, parseWhole, plainNumber, type Parsed, type SupplyUnit } from "@/shop/domain/units";
import type { QuoteDetail } from "@/shop/api/types";
import type { SpoolChoice } from "./filament-rows";
import type { SupplyRow } from "./supply-rows";

/** What the owner has typed, exactly as typed. */
export type QuoteFormValues = {
  filaments: { key: number; spoolId: string; grams: string }[];
  supplies: SupplyRow[];
  hours: string;
  minutes: string;
  quantity: string;
  designHours: string;
  designMinutes: string;
  finishingHours: string;
  finishingMinutes: string;
  packaging: string;
  /** Blank means "use the suggested price". */
  finalPrice: string;
  title: string;
  notes: string;
  customerId: number | null;
  customerName: string;
  contactLink: string;
};

export const splitTime = (minutes: number) => ({
  hours: minutes >= 60 ? String(Math.floor(minutes / 60)) : "",
  minutes: minutes % 60 > 0 ? String(minutes % 60) : "",
});

export function newQuoteValues(defaults: { spoolId?: number; packaging: number }): QuoteFormValues {
  return {
    filaments: [{ key: 0, spoolId: defaults.spoolId ? String(defaults.spoolId) : "", grams: "" }],
    supplies: [],
    hours: "", minutes: "", quantity: "1", designHours: "", designMinutes: "", finishingHours: "", finishingMinutes: "",
    packaging: plainNumber(defaults.packaging, 2), finalPrice: "", title: "", notes: "", customerId: null, customerName: "", contactLink: "",
  };
}

export function savedQuoteValues(quote: QuoteDetail): QuoteFormValues {
  const print = splitTime(quote.printMinutes);
  const design = splitTime(quote.designMinutes);
  const finishing = splitTime(quote.finishingMinutes);
  return {
    filaments: quote.filaments.map((f, key) => ({ key, spoolId: String(f.spoolId), grams: plainNumber(f.gramsPerPiece, 2) })),
    supplies: quote.supplies.map((s, key) => ({ key, supplyId: String(s.supplyId), amount: plainNumber(s.amountPerPiece, 2) })),
    hours: print.hours, minutes: print.minutes, quantity: String(quote.quantity),
    designHours: design.hours, designMinutes: design.minutes, finishingHours: finishing.hours, finishingMinutes: finishing.minutes,
    packaging: plainNumber(quote.packagingPerPiece, 2),
    finalPrice: quote.finalPrice === quote.suggestedPrice ? "" : plainNumber(quote.finalPrice, 2),
    title: quote.title, notes: quote.notes ?? "",
    customerId: quote.customer.id, customerName: quote.customer.name, contactLink: quote.customer.contactLink ?? "",
  };
}

/** The file, and how many pieces it makes at once, as typed. */
export type QuoteSource = ChosenFile & { pieces: string };
/** The chat tool adds this line to a quote made from an estimate. It is no longer true once a sliced file is read. */
const NOT_SLICED = "Estimate, not sliced yet:";

/** One piece's part of the file. Changes only what the file knows, and works it out from the file's exact totals each time. */
export function fillQuote(values: QuoteFormValues, from: QuoteSource, spools: readonly SpoolChoice[], previous: QuoteSource | null): QuoteFormValues {
  if (from.plates.length === 0) return previous?.file === from.file && previous.plates.length > 0 ? { ...values, ...fillPart(values, from, spools, null) } : values;
  const pieces = parseWhole(from.pieces);
  const untitled = values.title.trim() === "" || (previous !== null && values.title === titleFrom(previous.file.name));
  return {
    ...values,
    ...fillPart(values, from, spools, pieces.ok && pieces.value > 0 ? pieces.value : null),
    title: untitled ? titleFrom(from.file.name) : values.title,
    notes: values.notes.split("\n").filter((line) => !line.startsWith(NOT_SLICED)).join("\n"),
  };
}

/** Without a number of pieces, the amounts are left empty, so nothing wrong can be saved. */
function fillPart(values: QuoteFormValues, { file, plates }: ChosenFile, spools: readonly SpoolChoice[], pieces: number | null) {
  const { seconds, filaments } = totalOf(file.plates, plates);
  if (filaments.length === 0) return { filaments: values.filaments.map((row) => ({ ...row, grams: "" })), hours: "", minutes: "" };
  return {
    filaments: filaments.map((f, key) => ({ key, spoolId: spoolFor(f.material, spools, values.filaments[key]?.spoolId ?? ""), grams: pieces ? plainNumber(perPiece.grams(f.weight, pieces), 2) : "" })),
    ...(pieces ? splitTime(perPiece.minutes(seconds, pieces)) : { hours: "", minutes: "" }),
  };
}

export type ReadQuote = {
  /** Problems by field name, the same names the server uses. */
  errors: Record<string, string>;
  inputs: QuoteInputs | null;
  filaments: { spoolId: number; gramsPerPiece: number }[] | null;
  supplies: { supplyId: number; amountPerPiece: number }[] | null;
  finalPrice: number | null;
};

/** Reads the typed text into exact numbers. Inputs, filaments and supplies are null until they can be priced. */
export function readQuote(values: QuoteFormValues, unitOf: (supplyId: number) => SupplyUnit | undefined): ReadQuote {
  const errors: Record<string, string> = {};
  const read = (name: string, parsed: Parsed, tooSmall?: string): number => {
    if (!parsed.ok) errors[name] = parsed.message;
    else if (tooSmall && parsed.value < 1) errors[name] = tooSmall;
    else return parsed.value;
    return 0;
  };
  const filaments = values.filaments.map((f, index) => {
    if (f.spoolId === "") errors[`filaments.${index}.spoolId`] = "Pick a spool";
    return { spoolId: Number(f.spoolId), gramsPerPiece: read(`filaments.${index}.gramsPerPiece`, parseGrams(f.grams), "Enter more than 0 g") };
  });
  const supplies = values.supplies.map((s, index) => {
    const supplyId = Number(s.supplyId);
    if (s.supplyId === "") errors[`supplies.${index}.supplyId`] = "Pick a supply";
    return { supplyId, amountPerPiece: read(`supplies.${index}.amountPerPiece`, parseAmount(s.amount, unitOf(supplyId) ?? "piece"), "Enter more than 0") };
  });
  const inputs: QuoteInputs = {
    printMinutes: read("printMinutes", parseDuration(values.hours, values.minutes), "Enter the print time"),
    quantity: read("quantity", parseWhole(values.quantity), "Enter at least 1"),
    designMinutes: read("designMinutes", parseDuration(values.designHours, values.designMinutes)),
    finishingMinutes: read("finishingMinutes", parseDuration(values.finishingHours, values.finishingMinutes)),
    packagingPerPiece: read("packagingPerPiece", parseMoney(values.packaging.trim() || "0")),
  };
  const priceable = Object.keys(errors).length === 0;
  const finalPrice = values.finalPrice.trim() === "" ? null : read("finalPrice", parseMoney(values.finalPrice));
  if (values.title.trim() === "") errors.title = "Enter a title";
  if (values.customerId === null && values.customerName.trim() === "") errors["customer.name"] = "Enter the customer's name";
  return { errors, inputs: priceable ? inputs : null, filaments: priceable ? filaments : null, supplies: priceable ? supplies : null, finalPrice: errors.finalPrice ? null : finalPrice };
}
