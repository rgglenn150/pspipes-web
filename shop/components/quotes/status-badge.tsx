import { Badge } from "@/shop/components/ui/badge";
import type { QuoteStatus } from "@/shop/domain/quote-status";

export const STATUS_LABEL: Record<QuoteStatus, string> = { draft: "Draft", sent: "Sent", accepted: "Accepted", declined: "Declined" };
const LOOK: Record<QuoteStatus, string> = {
  draft: "border-input",
  sent: "bg-warning text-warning-foreground",
  accepted: "bg-foreground text-background",
  declined: "bg-muted text-muted-foreground",
};

export const StatusBadge = ({ status }: { status: QuoteStatus }) => <Badge variant="outline" className={LOOK[status]}>{STATUS_LABEL[status]}</Badge>;
