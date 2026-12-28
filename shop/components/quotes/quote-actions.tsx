"use client";

import { Link } from "@/shop/components/link";
import { useRouter } from "next/navigation";
import { SHOP } from "@/shop/address";
import { useState, useTransition } from "react";
import { createOrderAction } from "@/shop/api/saves";
import { deleteQuoteAction, setQuoteStatusAction, undoQuoteDecisionAction } from "@/shop/api/saves";
import { callAction } from "@/shop/components/call-action";
import { Notice } from "@/shop/components/notice";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/shop/components/ui/alert-dialog";
import { Button } from "@/shop/components/ui/button";
import { orderNumber, quoteNumber } from "@/shop/domain/dates";
import { canDelete, isLocked, nextStatuses, type QuoteStatus } from "@/shop/domain/quote-status";
import type { Result } from "@/shop/api/types";
import { CopyMessage } from "./copy-message";

const MARK: Record<QuoteStatus, string> = { draft: "Draft", sent: "Mark as sent", accepted: "Accepted", declined: "Declined" };

type Props = {
  id: number; status: QuoteStatus; message: string; unsaved?: boolean;
  /** An accepted quote's order. It is null for quotes accepted before orders existed. */
  order?: { id: number; empty: boolean } | null;
};

/** Copy, status, undo and delete for a saved quote. They wait until changes are saved, so the customer never gets an old price. */
export function QuoteActions({ id, status, message, unsaved = false, order = null }: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, startWork] = useTransition();
  const run = (action: () => Promise<Result<unknown>>, after?: () => void) =>
    startWork(async () => {
      const result = await callAction(action);
      setError(result.ok ? null : result.message);
      if (result.ok) after?.();
    });

  return (
    <div className="mb-5 grid gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {order && <Button asChild><Link href={`/orders/${order.id}`}>Open order {orderNumber(order.id)}</Link></Button>}
        {status === "accepted" && !order && <Button type="button" disabled={busy} onClick={() => run(() => createOrderAction(id))}>Create order</Button>}
        <CopyMessage message={message} disabled={unsaved} />
        {nextStatuses(status).map((next) => (
          <Button key={next} type="button" variant="outline" disabled={busy || unsaved} onClick={() => run(() => setQuoteStatusAction(id, next))}>{MARK[next]}</Button>
        ))}
        {isLocked(status) && (!order || order.empty) && <Button type="button" variant="outline" disabled={busy} onClick={() => run(() => undoQuoteDecisionAction(id))}>Undo {status}</Button>}
        {canDelete(status) && (
          <AlertDialog>
            <AlertDialogTrigger asChild><Button type="button" variant="ghost" disabled={busy} className="text-destructive">{status === "draft" ? "Delete draft" : "Delete quote"}</Button></AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete {quoteNumber(id)}?</AlertDialogTitle>
                <AlertDialogDescription>The quote will be gone for good. This can&apos;t be undone.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Keep it</AlertDialogCancel>
                <AlertDialogAction variant="destructive" onClick={() => run(() => deleteQuoteAction(id), () => router.replace(`${SHOP}/quotes`))}>Delete</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>
      {unsaved && <p className="text-sm text-muted-foreground">Save your changes before you copy the message or change the status.</p>}
      {order && !order.empty && <p className="text-sm text-muted-foreground">This order has prints or payments, so accepting it can&apos;t be undone. If it won&apos;t go ahead, cancel the order.</p>}
      {error && <Notice kind="error">{error}</Notice>}
    </div>
  );
}
