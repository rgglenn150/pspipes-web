"use client";

import { useId, useState, useTransition } from "react";
import { editOrderAction } from "@/shop/api/saves";
import { callAction } from "@/shop/components/call-action";
import { Field } from "@/shop/components/field";
import { Notice } from "@/shop/components/notice";
import { Section } from "@/shop/components/section";
import { Button } from "@/shop/components/ui/button";
import { Label } from "@/shop/components/ui/label";
import { Textarea } from "@/shop/components/ui/textarea";

export function OrderDetails({ id, dueDate, notes }: { id: number; dueDate: string | null; notes: string | null }) {
  const notesId = useId();
  const [values, setValues] = useState({ dueDate: dueDate ?? "", notes: notes ?? "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [saving, startSaving] = useTransition();
  const set = (changes: Partial<typeof values>) => { setValues((all) => ({ ...all, ...changes })); setNotice(null); };
  const submit = () =>
    startSaving(async () => {
      const result = await callAction(() => editOrderAction(id, { dueDate: values.dueDate || null, notes: values.notes }));
      setErrors(result.ok ? {} : (result.fields ?? {}));
      setNotice(result.ok ? { kind: "success", text: "Saved." } : result.fields ? null : { kind: "error", text: result.message });
    });
  return (
    <Section title="Details">
      <form noValidate className="grid gap-4" onSubmit={(event) => { event.preventDefault(); submit(); }}>
        <Field label="Due date (optional)" type="date" className="max-w-52" value={values.dueDate} onValueChange={(value) => set({ dueDate: value })} error={errors.dueDate} />
        <div className="grid gap-1.5">
          <Label htmlFor={notesId}>Notes (optional)</Label>
          <Textarea id={notesId} value={values.notes} onChange={(event) => set({ notes: event.target.value })} maxLength={2_000} className="bg-card" />
        </div>
        {notice && <Notice kind={notice.kind}>{notice.text}</Notice>}
        <Button type="submit" variant="outline" disabled={saving} className="justify-self-start">{saving ? "Saving…" : "Save details"}</Button>
      </form>
    </Section>
  );
}
