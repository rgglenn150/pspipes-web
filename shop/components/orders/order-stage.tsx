"use client";

import { cn } from "cn";
import { Link } from "@/shop/components/link";
import { useState, useTransition } from "react";
import { setOrderStageAction } from "@/shop/api/saves";
import { callAction } from "@/shop/components/call-action";
import { Notice } from "@/shop/components/notice";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/shop/components/ui/alert-dialog";
import { Button } from "@/shop/components/ui/button";
import { piecesToPrint, type OrderStage as Stage } from "@/shop/domain/orders";
import { STAGE_LABEL } from "./order-badges";

const OPEN_STAGES = ["todo", "ready", "delivered"] as const;

export function OrderStage({ id, stage, good, quantity }: { id: number; stage: Stage; good: number; quantity: number }) {
  // A stage waiting for an answer, because fewer pieces are logged than ordered (FR-021)
  const [asking, setAsking] = useState<Stage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, startWork] = useTransition();
  const move = (to: Stage) =>
    startWork(async () => {
      const result = await callAction(() => setOrderStageAction(id, to));
      setError(result.ok ? null : result.message);
    });
  const forward = (to: Stage) => OPEN_STAGES.findIndex((s) => s === to) > OPEN_STAGES.findIndex((s) => s === stage);
  const choose = (to: Stage) => (forward(to) && piecesToPrint(quantity, good) > 0 ? setAsking(to) : move(to));

  if (stage === "cancelled") {
    return (
      <div className="grid justify-items-start gap-2">
        <p className="text-sm text-muted-foreground">This order is cancelled. Its prints and payments are kept, and no new prints can be logged.</p>
        <Button type="button" variant="outline" disabled={busy} onClick={() => move("todo")}>Reopen order</Button>
        {error && <Notice kind="error">{error}</Notice>}
      </div>
    );
  }
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <div role="group" aria-label="Stage" className="grid grid-cols-3 gap-1 rounded-md bg-muted p-1">
          {OPEN_STAGES.map((option) => (
            <button
              key={option} type="button" aria-pressed={stage === option} disabled={busy} onClick={() => stage !== option && choose(option)}
              className={cn("rounded-sm px-4 py-1.5 text-sm text-muted-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", stage === option && "bg-card font-medium text-foreground shadow-xs")}
            >
              {STAGE_LABEL[option]}
            </button>
          ))}
        </div>
        <AlertDialog>
          <AlertDialogTrigger asChild><Button type="button" variant="ghost" disabled={busy} className="text-destructive">Cancel order</Button></AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Cancel this order?</AlertDialogTitle>
              <AlertDialogDescription>It leaves your open orders. Its prints and payments are kept, and you can reopen it.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep it</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={() => move("cancelled")}>Yes, cancel order</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
      {stage === "todo" && good >= quantity && (
        <Notice kind="success">
          All {quantity} printed. <button type="button" className="font-medium underline underline-offset-2" disabled={busy} onClick={() => move("ready")}>Mark as ready</button>
        </Notice>
      )}
      {error && <Notice kind="error">{error}</Notice>}

      <AlertDialog open={asking !== null} onOpenChange={(open) => { if (!open) setAsking(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Log the print first?</AlertDialogTitle>
            <AlertDialogDescription>Only {good} of {quantity} are logged as printed. Without the print, your filament and supplies stay too high.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button type="button" variant="outline" onClick={() => { if (asking) move(asking); setAsking(null); }}>Continue without it</Button>
            <Button asChild onClick={() => setAsking(null)}><Link href={`/orders/${id}?log=1`}>Log a print</Link></Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
