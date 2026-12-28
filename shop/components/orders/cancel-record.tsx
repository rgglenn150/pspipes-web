"use client";

import { useState, useTransition } from "react";
import { callAction } from "@/shop/components/call-action";
import { Field } from "@/shop/components/field";
import { Notice } from "@/shop/components/notice";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/shop/components/ui/alert-dialog";
import { Button } from "@/shop/components/ui/button";
import type { Result } from "@/shop/api/types";

type Props<T> = { trigger: React.ReactElement; title: string; description: string; confirm: string; action: (input: { reason: string }) => Promise<Result<T>>; onDone?: (data: T) => void };

/** Asks why, then cancels a print or payment. The dialog stays open if it fails. */
export function CancelRecord<T>({ trigger, title, description, confirm, action, onDone }: Props<T>) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<{ field?: string; message?: string }>({});
  const [busy, startWork] = useTransition();
  const submit = () =>
    startWork(async () => {
      const result = await callAction(() => action({ reason }));
      if (!result.ok) return setError(result.fields ? { field: result.fields.reason } : { message: result.message });
      setOpen(false);
      onDone?.(result.data);
    });
  return (
    <AlertDialog open={open} onOpenChange={(next) => { setOpen(next); setReason(""); setError({}); }}>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <form noValidate className="grid gap-4" onSubmit={(event) => { event.preventDefault(); submit(); }}>
          <Field label="Reason" placeholder="Logged by mistake" value={reason} onValueChange={(value) => { setReason(value); setError({}); }} error={error.field} />
          {error.message && <Notice kind="error">{error.message}</Notice>}
          <AlertDialogFooter>
            <AlertDialogCancel type="button">Keep it</AlertDialogCancel>
            <Button type="submit" variant="destructive" disabled={busy}>{busy ? "Saving…" : confirm}</Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
