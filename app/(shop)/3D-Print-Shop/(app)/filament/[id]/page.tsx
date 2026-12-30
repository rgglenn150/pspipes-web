import type { Metadata } from "next";
import { load, numberFrom } from "@/shop/api/backend";
import { Link } from "@/shop/components/link";
import { ArchiveSpool, CorrectWeight } from "@/shop/components/filament/spool-detail";
import { ColorSwatch, MaterialBadge, swatchHex } from "@/shop/components/filament/filament-visuals";
import { SpoolForm } from "@/shop/components/filament/spool-form";
import { GramsBar } from "@/shop/components/filament/spool-list";
import { PageHeader } from "@/shop/components/page-header";
import { HistoryText } from "@/shop/components/prints/history-text";
import { Section } from "@/shop/components/section";
import { Badge } from "@/shop/components/ui/badge";
import { formatDateTime } from "@/shop/domain/dates";
import { formatGrams, formatSignedGrams } from "@/shop/domain/units";

export const metadata: Metadata = { title: "Spool" };

export default async function SpoolPage({ params }: PageProps<"/3D-Print-Shop/filament/[id]">) {
  const { id } = await params;
  const { spool, currencySymbol, timeZone } = await load("spool", `/filament/${numberFrom(id)}`);
  const archived = spool.archivedAt !== null;
  const low = !archived && spool.low;
  return (
    <>
      <Link href="/filament" className="mb-2 inline-block text-sm text-muted-foreground hover:underline">← Filament</Link>
      <PageHeader title={`${spool.material}, ${spool.color}`}>
        <ColorSwatch hex={swatchHex(spool)} className="size-5" />
        <MaterialBadge material={spool.material} />
        {archived ? <Badge variant="secondary">Archived</Badge> : low && <Badge>Low</Badge>}
      </PageHeader>
      <div className="grid max-w-3xl gap-5">
        <div className="grid gap-2">
          <p><span className="text-3xl font-semibold tabular-nums">{formatGrams(spool.gramsLeft)}</span> left of {formatGrams(spool.netWeight)}</p>
          <GramsBar spool={spool} low={low} />
        </div>
        {!archived && <CorrectWeight spoolId={spool.id} />}
        <Section title="History">
          <ol className="grid divide-y text-sm">
            {spool.history.map((entry) => (
              <li key={entry.id} className="flex items-baseline justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
                <span className="min-w-0">
                  <span className="block wrap-anywhere"><HistoryText printId={entry.printId}>{entry.kind === "opening" ? "Opening weight" : entry.reason}</HistoryText></span>
                  <span className="text-muted-foreground">{entry.kind === "correction" ? "Correction, " : entry.kind === "print" && "Print, "}{formatDateTime(entry.createdAt, timeZone)}</span>
                </span>
                <span className="shrink-0 font-medium tabular-nums">{formatSignedGrams(entry.change)}</span>
              </li>
            ))}
          </ol>
        </Section>
        <Section title="Details" description="A new price is used in new quotes only.">
          <SpoolForm currencySymbol={currencySymbol} spool={spool} />
        </Section>
        <ArchiveSpool spoolId={spool.id} archived={archived} />
      </div>
    </>
  );
}
