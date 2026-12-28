import { Link } from "@/shop/components/link";

/** One line of a spool's or supply's history. Lines made by a print link to it. */
export const HistoryText = ({ printId, children }: { printId: number | null; children: React.ReactNode }) =>
  printId === null ? children : <Link href={`/orders/prints/${printId}`} className="underline underline-offset-2">{children}</Link>;
