import { formatDate } from "./dates";
import { formatSignedAmount, formatSignedGrams } from "./units";

export const ACTION_LABEL = {
  "quote.added": "Quote added",
  "quote.edited": "Quote edited",
  "quote.sent": "Quote sent",
  "quote.accepted": "Quote accepted, order created",
  "quote.declined": "Quote declined",
  "quote.undone": "Quote decision undone",
  "quote.deleted": "Quote deleted",
  "order.created": "Order created",
  "order.stage": "Order stage changed",
  "order.cancelled": "Order cancelled",
  "order.reopened": "Order reopened",
  "order.edited": "Order edited",
  "print.logged": "Print logged",
  "print.cancelled": "Print cancelled, materials put back",
  "payment.received": "Payment received",
  "payment.returned": "Money given back",
  "payment.cancelled": "Payment cancelled",
  "spool.added": "Spool added",
  "spool.edited": "Spool edited",
  "spool.corrected": "Spool weight corrected",
  "spool.archived": "Spool archived",
  "spool.restored": "Spool restored",
  "supply.added": "Supply added",
  "supply.edited": "Supply edited",
  "supply.bought": "Supply bought",
  "supply.used": "Supply used",
  "supply.counted": "Supply count corrected",
  "supply.archived": "Supply archived",
  "supply.restored": "Supply restored",
  "settings.changed": "Settings changed",
  "key.made": "New key for Claude made",
  "key.ended": "Claude's key switched off",
  "backup.restored": "Backup restored",
  "history.began": "Full history starts here",
} as const;
export type HistoryAction = keyof typeof ACTION_LABEL;
export const HISTORY_ACTIONS = Object.keys(ACTION_LABEL) as HistoryAction[];

export const HISTORY_AREAS = ["quotes", "orders", "prints", "payments", "filament", "supplies", "settings"] as const;
export type HistoryArea = (typeof HISTORY_AREAS)[number];

export type StockLine = { kind: "spools" | "supplies"; id: number; name: string; unit: "gram" | "piece" | "meter"; change: number; corrected: boolean };
/** Without values when only the fact that it changed may be told, as for notes. */
export type DetailChange = { label: string; from: string | null; to: string | null };

/** An accepted quote only has its order when both were made together. */
export const actionLabel = (action: HistoryAction, areas: readonly HistoryArea[]) =>
  action === "quote.accepted" && !areas.includes("orders") ? "Quote accepted" : ACTION_LABEL[action];

export const changeText = ({ label, from, to }: DetailChange) => (from === null || to === null ? `${label} changed` : `${label} ${from} → ${to}`);

export const stockText = ({ unit, change, corrected }: StockLine) =>
  (unit === "gram" ? formatSignedGrams(change) : formatSignedAmount(change, unit)) + (corrected ? ", count corrected" : "");

/** Keeps the order. The day is the one in the shop's own time zone. */
export function byDay<T extends { createdAt: Date }>(entries: readonly T[], timeZone: string): { day: string; entries: T[] }[] {
  const days: { day: string; entries: T[] }[] = [];
  for (const entry of entries) {
    const day = formatDate(entry.createdAt, timeZone);
    if (days.at(-1)?.day !== day) days.push({ day, entries: [] });
    days.at(-1)?.entries.push(entry);
  }
  return days;
}
