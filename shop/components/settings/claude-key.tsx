"use client";

import { Check, Copy } from "lucide-react";
import { useId, useState, useTransition } from "react";
import { endKey, makeKey } from "@/shop/api/actions";
import type { KeyStatus } from "@/shop/api/types";
import { callAction } from "@/shop/components/call-action";
import { Notice } from "@/shop/components/notice";
import { Section } from "@/shop/components/section";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/shop/components/ui/alert-dialog";
import { Button } from "@/shop/components/ui/button";
import { Input } from "@/shop/components/ui/input";
import { Label } from "@/shop/components/ui/label";
import { formatDateTime } from "@/shop/domain/dates";

/** Asks for the key without showing it, and keeps it in the Mac's own password storage. */
const STORE = "security add-generic-password -U -s weeboo-shop -a key -w";

export function ClaudeKey({ status, timeZone }: { status: KeyStatus | null; timeZone: string }) {
  // Only here, until the page is left. The shop itself can't show it again.
  const [key, setKey] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, startWork] = useTransition();
  const run = <T,>(action: Parameters<typeof callAction<T>>[0], done: (data: T) => void) =>
    startWork(async () => {
      setError("");
      const result = await callAction(action);
      if (result.ok) return done(result.data);
      setError(result.error === "unavailable" || result.error === "failed" ? "The shop can't be reached right now. Please try again." : result.message);
    });
  const make = () => run(makeKey, (made) => setKey(made.key));
  const end = () => run(endKey, () => setKey(null));
  return (
    <Section title="Claude's key" description="Lets Claude log your prints and save draft quotes when you ask in a chat. With it, Claude sees spools, supplies and what open orders still need, but no customers, contacts or payments.">
      {error && <Notice kind="error">{error}</Notice>}
      {key && <NewKey value={key} />}
      {!key && status && <p className="text-sm">Made on {formatDateTime(status.madeAt, timeZone)}. {status.lastUsedAt ? `Last used on ${formatDateTime(status.lastUsedAt, timeZone)}.` : "Not used yet."}</p>}
      {!key && !status && <p className="text-sm">There is no key, so Claude can&apos;t open the shop.</p>}
      <div className="flex flex-wrap gap-3">
        {status || key ? (
          <>
            <Ask button="Make a new key" title="Make a new key?" text="The key Claude uses now stops working at once. You then store the new one on your Mac." busy={busy} onYes={make} />
            <Ask button="Switch off" title="Switch off Claude's key?" text="Claude can't open the shop anymore. What it added stays. You can make a new key anytime." busy={busy} onYes={end} />
          </>
        ) : (
          <Button type="button" variant="outline" disabled={busy} onClick={make}>{busy ? "Making…" : "Make a key"}</Button>
        )}
      </div>
    </Section>
  );
}

function NewKey({ value }: { value: string }) {
  return (
    <div className="grid gap-4 rounded-md border p-3">
      <p className="text-sm">This is the only time the key is shown. Store it on the Mac where you use Claude:</p>
      <ol className="grid list-decimal gap-4 pl-5 text-sm">
        <li><CopyField label="Command" button="Copy command" value={STORE} hint="Paste it in Terminal and press Return. It asks for a password." /></li>
        <li><CopyField label="Key" button="Copy key" value={value} hint="Paste it there and press Return, then once more. Nothing appears while you paste." /></li>
      </ol>
      <Notice kind="warning">Never paste the key in a chat, not even to Claude.</Notice>
    </div>
  );
}

function CopyField({ label, button, value, hint }: { label: string; button: string; value: string; hint: string }) {
  const id = useId();
  const [copied, setCopied] = useState(false);
  const copy = () =>
    navigator.clipboard.writeText(value).then(
      () => { setCopied(true); setTimeout(() => setCopied(false), 2_500); },
      () => document.getElementById(id)?.focus(), // which selects it, to copy by hand
    );
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex flex-wrap gap-2">
        <Input id={id} readOnly value={value} autoComplete="off" spellCheck={false} onFocus={(event) => event.target.select()} aria-describedby={`${id}-hint`} className="min-w-0 flex-1 basis-56 font-mono" />
        <Button type="button" variant="outline" onClick={copy}>{copied ? <Check aria-hidden /> : <Copy aria-hidden />}<span aria-live="polite">{copied ? "Copied" : button}</span></Button>
      </div>
      <p id={`${id}-hint`} className="text-muted-foreground">{hint}</p>
    </div>
  );
}

function Ask({ button, title, text, busy, onYes }: { button: string; title: string; text: string; busy: boolean; onYes: () => void }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild><Button type="button" variant="outline" disabled={busy}>{button}</Button></AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{text}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep it</AlertDialogCancel>
          <AlertDialogAction onClick={onYes}>{button}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
