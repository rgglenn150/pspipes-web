export const ORDER_STAGES = ["todo", "ready", "delivered", "cancelled"] as const;
export type OrderStage = (typeof ORDER_STAGES)[number];

/** The owner may move an order back after a mistake. A cancelled order can only be reopened. */
export const canMoveStage = (from: OrderStage, to: OrderStage) => from !== to && (from !== "cancelled" || to === "todo");

/** Days compare correctly as text, because they are written year first. */
export const isLate = (order: { stage: OrderStage; dueDate: string | null }, today: string) =>
  (order.stage === "todo" || order.stage === "ready") && order.dueDate !== null && order.dueDate < today;

export const piecesToPrint = (quantity: number, good: number) => Math.max(quantity - good, 0);

export type PaidState = "unpaid" | "partly" | "paid";
export type Balance = { kept: number; balance: number; state: PaidState };

export function balanceOfKept(price: number, kept: number): Balance {
  const balance = price - kept;
  return { kept, balance, state: balance <= 0 ? "paid" : kept > 0 ? "partly" : "unpaid" };
}

export const balanceOf = (price: number, payments: readonly { kind: "received" | "returned"; amount: number; cancelledAt: Date | null }[]): Balance =>
  balanceOfKept(price, payments.reduce((sum, p) => (p.cancelledAt ? sum : sum + (p.kind === "received" ? p.amount : -p.amount)), 0));
