"use client";

import { cn } from "cn";
import { useId, useState, useTransition } from "react";
import { cancelPaymentAction, recordPaymentAction } from "@/shop/api/saves";
import { callAction } from "@/shop/components/call-action";
import { Field } from "@/shop/components/field";
import { Notice } from "@/shop/components/notice";
import { Section } from "@/shop/components/section";
import { Button } from "@/shop/components/ui/button";
import { formatCalendarDate } from "@/shop/domain/dates";
import type { Balance } from "@/shop/domain/orders";
import { formatMoney, parseMoney, plainNumber } from "@/shop/domain/units";
import type { Payment } from "@/shop/api/types";
import { balanceText } from "./order-badges";
import { CancelRecord } from "./cancel-record";

type Props = { orderId: number; price: number; balance: Balance; payments: Payment[]; symbol: string; today: string; cancelled: boolean };

export function Payments({ orderId, price, balance, payments, symbol, today, cancelled }: Props) {
  return (
    <Section title="Payments">
      <p className="text-sm">
        <span className="text-2xl font-semibold tabular-nums">{formatMoney(cancelled ? balance.kept : Math.max(balance.balance, 0), symbol)}</span> {cancelled ? "kept from a cancelled order" : "still owed"}
        <span className="block text-muted-foreground">{!cancelled && `${balanceText(balance, symbol)}. `}Price {formatMoney(price, symbol)}</span>
      </p>
      {payments.length > 0 && (
        <ul aria-label="Payments" className="grid divide-y border-y text-sm">
          {payments.map((payment) => (
            <li key={payment.id} className="flex items-center justify-between gap-4 py-2.5">
              <span className="min-w-0">
                <span className={cn("block wrap-anywhere", payment.cancelledAt && "text-muted-foreground line-through")}>{payment.kind === "received" ? "Received" : "Given back"}{payment.method && `, ${payment.method}`}</span>
                <span className="block wrap-anywhere text-muted-foreground">{formatCalendarDate(payment.paidOn)}{payment.cancelReason && ` · Cancelled: ${payment.cancelReason}`}</span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                <span className={cn("font-medium tabular-nums", payment.cancelledAt && "text-muted-foreground line-through")}>{payment.kind === "returned" && "−"}{formatMoney(payment.amount, symbol)}</span>
                {!payment.cancelledAt && (
                  <CancelRecord
                    trigger={<Button type="button" size="sm" variant="ghost">Cancel<span className="sr-only"> payment of {formatMoney(payment.amount, symbol)}</span></Button>}
                    title="Cancel this payment?" description="It stays in the list, crossed out, and no longer counts." confirm="Cancel payment" action={(input) => cancelPaymentAction(payment.id, input)}
                  />
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
      {/* A new form after every payment, so it starts from the new balance and has its own key. */}
      <PaymentForm key={`${payments.length}-${balance.kept}`} orderId={orderId} balance={balance} symbol={symbol} today={today} cancelled={cancelled} />
    </Section>
  );
}

function PaymentForm({ orderId, balance, symbol, today, cancelled }: Pick<Props, "orderId" | "balance" | "symbol" | "today" | "cancelled">) {
  const methods = useId();
  const [requestKey] = useState(() => crypto.randomUUID());
  const [kind, setKind] = useState<"received" | "returned">(cancelled && balance.kept > 0 ? "returned" : "received");
  const [values, setValues] = useState({ amount: !cancelled && balance.balance > 0 ? plainNumber(balance.balance, 2) : "", paidOn: today, method: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const field = (name: keyof typeof values) => ({
    value: values[name], error: errors[name],
    onValueChange: (value: string) => { setValues((all) => ({ ...all, [name]: value })); setErrors({}); setFailure(null); },
  });
  const amount = parseMoney(values.amount);
  const extra = kind === "received" && !cancelled && amount.ok ? amount.value - Math.max(balance.balance, 0) : 0;

  function submit() {
    if (!amount.ok) return setErrors({ amount: amount.message });
    startSaving(async () => {
      const result = await callAction(() => recordPaymentAction({ requestKey, orderId, kind, amount: amount.value, paidOn: values.paidOn, method: values.method }));
      if (!result.ok) {
        setErrors(result.fields ?? {});
        setFailure(result.fields ? null : result.message);
      }
    });
  }
  return (
    <form noValidate className="grid gap-4" onSubmit={(event) => { event.preventDefault(); submit(); }}>
      {balance.kept > 0 && (
        <div role="group" aria-label="Payment direction" className="grid grid-cols-2 gap-1 rounded-md bg-muted p-1 sm:max-w-80">
          {(["received", "returned"] as const).map((option) => (
            <button
              key={option} type="button" aria-pressed={kind === option} onClick={() => { setKind(option); setErrors({}); }}
              className={cn("rounded-sm px-2 py-1.5 text-sm text-muted-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", kind === option && "bg-card font-medium text-foreground shadow-xs")}
            >
              {option === "received" ? "Received" : "Given back"}
            </button>
          ))}
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Amount" inputMode="decimal" prefix={symbol} {...field("amount")} />
        <Field label="Date" type="date" max={today} {...field("paidOn")} />
        <Field label="How (optional)" placeholder="GCash" list={methods} {...field("method")} />
        <datalist id={methods}><option value="Cash" /><option value="GCash" /><option value="Bank transfer" /></datalist>
      </div>
      {extra > 0 && <Notice kind="warning">This is {formatMoney(extra, symbol)} more than what is owed. Is that right?</Notice>}
      {failure && <Notice kind="error">{failure}</Notice>}
      <Button type="submit" variant="outline" disabled={saving} className="justify-self-start">{saving ? "Saving…" : kind === "received" ? "Record payment" : "Record money given back"}</Button>
    </form>
  );
}
