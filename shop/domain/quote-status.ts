export const QUOTE_STATUSES = ["draft", "sent", "accepted", "declined"] as const;
export type QuoteStatus = (typeof QUOTE_STATUSES)[number];

const NEXT: Record<QuoteStatus, readonly QuoteStatus[]> = {
  draft: ["sent", "accepted", "declined"],
  sent: ["accepted", "declined"],
  accepted: [],
  declined: [],
};

export const nextStatuses = (from: QuoteStatus) => NEXT[from];
export const canChangeStatus = (from: QuoteStatus, to: QuoteStatus) => NEXT[from].includes(to);
/** A decided quote can be read and copied, but not edited until the decision is undone. */
export const isLocked = (status: QuoteStatus) => NEXT[status].length === 0;
/** An accepted quote has an order, so it is undone first. */
export const canDelete = (status: QuoteStatus) => status !== "accepted";

/** Where a decided quote goes when the decision was a mistake. Null when there is nothing to undo. */
export const statusAfterUndo = (status: QuoteStatus, wasSent: boolean): QuoteStatus | null => (isLocked(status) ? (wasSent ? "sent" : "draft") : null);
