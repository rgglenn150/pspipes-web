import { Badge } from "@/shop/components/ui/badge";
import type { Balance, OrderStage } from "@/shop/domain/orders";
import { formatMoney } from "@/shop/domain/units";

export const STAGE_LABEL: Record<OrderStage, string> = { todo: "To do", ready: "Ready", delivered: "Delivered", cancelled: "Cancelled" };
const LOOK: Record<OrderStage, string> = {
  todo: "border-input", ready: "bg-warning text-warning-foreground", delivered: "bg-foreground text-background", cancelled: "bg-muted text-muted-foreground",
};

export const StageBadge = ({ stage }: { stage: OrderStage }) => <Badge variant="outline" className={LOOK[stage]}>{STAGE_LABEL[stage]}</Badge>;

export function balanceText({ state, balance }: Balance, symbol: string): string {
  if (state === "paid") return balance < 0 ? `Paid, ${formatMoney(-balance, symbol)} extra` : "Paid";
  return `${state === "partly" ? "Partly paid, " : "Unpaid, "}${formatMoney(balance, symbol)} to go`;
}
