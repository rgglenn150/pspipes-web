"use client";

import { Download } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { SHOP } from "@/shop/address";
import type { BackupStatus, RestoreReport, Result, Settings } from "@/shop/api/types";
import { callAction } from "@/shop/components/call-action";
import { Notice } from "@/shop/components/notice";
import { Section } from "@/shop/components/section";
import { Button } from "@/shop/components/ui/button";
import { formatDateTime } from "@/shop/domain/dates";
import { formatMoney } from "@/shop/domain/units";

const MOST_SENT = 4 * 1024 * 1024;

type Props = { backup: BackupStatus; settings: Settings; downloadFailed: boolean };

export function Backup({ backup, settings, downloadFailed }: Props) {
  // Stays after a restore, when the shop is no longer empty.
  const [report, setReport] = useState<RestoreReport | null>(null);
  return (
    <Section title="Backup" description="A file with every quote, order, print, payment, spool and supply. It has your customers' names, so keep it private.">
      <DailyCopies backup={backup} timeZone={settings.timeZone} />
      {downloadFailed && <Notice kind="error">The backup couldn&apos;t be made right now. Please try again.</Notice>}
      <Button asChild variant="outline" className="justify-self-start">
        <a href={`${SHOP}/backup`}><Download aria-hidden />Download backup</a>
      </Button>
      {report && <Restored report={report} settings={settings} />}
      {backup.empty && !report && <Restore onDone={setReport} />}
    </Section>
  );
}

function DailyCopies({ backup, timeZone }: { backup: BackupStatus; timeZone: string }) {
  const last = backup.lastAt && formatDateTime(backup.lastAt, timeZone);
  if (!backup.on) return <Notice kind="warning">Automatic daily copies are off, because the server has no backup key yet. {last ? `The last copy is from ${last}.` : "Download a backup yourself until then."}</Notice>;
  if (backup.failed) return <Notice kind="warning">The latest automatic copy failed. It is tried again every hour. {last ? `The last good one is from ${last}.` : "There is no good one yet, so download a backup yourself."}</Notice>;
  if (backup.late) return <Notice kind="warning">The last automatic copy is more than 2 days old, from {last}. Download a backup yourself.</Notice>;
  if (last) return <p className="text-sm">Last automatic copy: {last}. The last 14 days are kept.</p>;
  return <p className="text-sm">{backup.empty ? "Automatic daily copies start when the shop has its first record." : "The first automatic copy is made within about an hour."}</p>;
}

async function sendFile(file: File, key: string): Promise<Result<RestoreReport>> {
  const packed = await new Response(file.stream().pipeThrough(new CompressionStream("gzip"))).blob();
  if (packed.size > MOST_SENT) return { ok: false, error: "too_large", message: "This file is too large to be a backup of the shop. Nothing was restored." };
  const response = await fetch(`${SHOP}/backup`, { method: "POST", headers: { "Content-Type": "application/gzip", "Idempotency-Key": key }, body: packed });
  return response.json();
}

function Restore({ onDone }: { onDone: (report: RestoreReport) => void }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [chosen, setChosen] = useState<{ file: File; key: string } | null>(null);
  const [error, setError] = useState("");
  const [busy, startWork] = useTransition();
  const restore = ({ file, key }: { file: File; key: string }) =>
    startWork(async () => {
      setError("");
      const result = await callAction(() => sendFile(file, key));
      if (!result.ok) return setError(result.error === "unavailable" || result.error === "failed" ? "The shop can't be reached right now, so this may not be restored. Try again: it won't be restored twice." : result.message);
      onDone(result.data);
      router.refresh();
    });
  return (
    <div className="grid gap-3 border-t pt-4">
      <p className="text-sm text-muted-foreground">Lost your records? Restore them from a backup file. This works only while the shop is empty, and it also brings back the settings of that backup.</p>
      <input
        ref={input} type="file" accept=".json,application/json" aria-label="Backup file" className="sr-only" tabIndex={-1}
        onChange={(event) => { const file = event.target.files?.[0]; setError(""); setChosen(file ? { file, key: crypto.randomUUID() } : null); }}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" disabled={busy} onClick={() => input.current?.click()}>{chosen ? "Choose another file" : "Choose a backup file"}</Button>
        {chosen && <Button type="button" disabled={busy} onClick={() => restore(chosen)}>{busy ? "Restoring…" : "Restore this file"}</Button>}
      </div>
      {chosen && <p className="text-sm wrap-anywhere">{chosen.file.name}</p>}
      {error && <Notice kind="error">{error}</Notice>}
    </div>
  );
}

function Restored({ report: { madeAt, totals }, settings }: { report: RestoreReport; settings: Settings }) {
  const money = (centavos: number) => formatMoney(centavos, settings.currencySymbol);
  const { counts } = totals;
  const facts: [string, string | number][] = [
    ["Quotes", counts.quotes], ["Orders", counts.orders], ["Prints", counts.prints], ["Payments", counts.payments], ["Spools", counts.spools], ["Supplies", counts.supplies],
    ["All quote prices", money(totals.quotePrices)], ["Received", money(totals.received)], ["Returned", money(totals.returned)], ["Print costs", money(totals.printCosts)],
  ];
  return (
    <div className="grid gap-3">
      <Notice kind="success">Everything from the backup of {formatDateTime(new Date(madeAt), settings.timeZone)} is back. The shop compared all records with the file and found no differences.</Notice>
      <dl aria-label="Restored" className="grid grid-cols-2 gap-x-5 gap-y-1 text-sm">
        {facts.map(([label, value]) => <div key={label} className="flex justify-between gap-3"><dt className="text-muted-foreground">{label}</dt><dd className="tabular-nums">{value}</dd></div>)}
      </dl>
    </div>
  );
}
