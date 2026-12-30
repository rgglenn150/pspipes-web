import { cn } from "cn";
import { Link } from "@/shop/components/link";
import { Badge } from "@/shop/components/ui/badge";
import { ColorSwatch, MaterialBadge, swatchHex } from "@/shop/components/filament/filament-visuals";
import {  } from "@/shop/domain/stock";
import { formatGrams, formatMoney } from "@/shop/domain/units";
import type { Spool } from "@/shop/api/types";

export function GramsBar({ spool, low }: { spool: Spool; low: boolean }) {
  return (
    <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-muted">
      <div className={cn("h-full rounded-full", low ? "bg-primary" : "bg-foreground/60")} style={{ width: `${(spool.gramsLeft / spool.netWeight) * 100}%` }} />
    </div>
  );
}

export function SpoolList({ spools, currencySymbol }: { spools: Spool[]; currencySymbol: string }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {spools.map((spool) => {
        const low = !spool.archivedAt && spool.low;
        return (
          <li key={spool.id}>
            <Link href={`/filament/${spool.id}`} className="grid h-full content-between gap-3 rounded-lg border bg-card p-4 hover:border-foreground/30">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-medium">
                    <ColorSwatch hex={swatchHex(spool)} />
                    <span className="wrap-anywhere">{spool.material}, {spool.color}</span>
                    <MaterialBadge material={spool.material} />
                  </p>
                  <p className="text-sm wrap-anywhere text-muted-foreground">
                    {spool.brand && `${spool.brand} · `}{formatMoney(spool.price, currencySymbol)} for {formatGrams(spool.netWeight)}
                  </p>
                </div>
                {low && <Badge>Low</Badge>}
              </div>
              <div className="grid gap-1.5">
                <p className="text-sm"><span className="text-lg font-semibold tabular-nums">{formatGrams(spool.gramsLeft)}</span> left</p>
                <GramsBar spool={spool} low={low} />
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
