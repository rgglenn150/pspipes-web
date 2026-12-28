import { Link } from "@/shop/components/link";
import { useId } from "react";
import { Badge } from "@/shop/components/ui/badge";
import { costLabel, groupSupplies } from "@/shop/domain/supplies";
import { formatAmount } from "@/shop/domain/units";
import type { Supply } from "@/shop/api/types";

export type ListedSupply = Supply & { low: boolean };

export function SupplyList({ supplies, currencySymbol }: { supplies: ListedSupply[]; currencySymbol: string }) {
  const id = useId();
  const groups = groupSupplies(supplies);
  return (
    <div className="grid gap-6">
      {groups.map(({ group, items }, index) => (
        <section key={group ?? ""} aria-labelledby={`${id}-${index}`} className="grid gap-2">
          <h2 id={`${id}-${index}`} className="text-sm font-medium wrap-anywhere text-muted-foreground">{group ?? (groups.length > 1 ? "No group" : "All supplies")}</h2>
          <ul className="divide-y overflow-hidden rounded-lg border bg-card">
            {items.map((supply) => (
              <li key={supply.id}>
                <Link href={`/supplies/${supply.id}`} className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-accent/60">
                  <span className="min-w-0">
                    <span className="block font-medium wrap-anywhere">{supply.name}</span>
                    <span className="block text-sm text-muted-foreground">{costLabel(supply, currencySymbol)}</span>
                  </span>
                  <span className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                    {supply.low && !supply.archivedAt && <Badge>Low</Badge>}
                    <span className="font-semibold tabular-nums">{formatAmount(supply.amountLeft, supply.unit)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
