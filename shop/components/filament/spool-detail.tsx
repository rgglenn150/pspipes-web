"use client";

import { useState, useTransition } from "react";
import { archiveSpoolAction, correctSpoolAction, restoreSpoolAction } from "@/shop/api/saves";
import { callAction } from "@/shop/components/call-action";
import { Field } from "@/shop/components/field";
import { Notice } from "@/shop/components/notice";
import { Section } from "@/shop/components/section";
import { Button } from "@/shop/components/ui/button";
import { parseGrams } from "@/shop/domain/units";

export function CorrectWeight({ spoolId }: { spoolId: number }) {
  const [gramsLeft, setGramsLeft] = useState("");
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [saving, startSaving] = useTransition();

  function submit() {
    const parsed = parseGrams(gramsLeft);
    if (!parsed.ok) return setErrors({ gramsLeft: parsed.message });
    startSaving(async () => {
      const result = await callAction(() => correctSpoolAction(spoolId, { gramsLeft: parsed.value, reason }));
      setErrors(result.ok ? {} : (result.fields ?? {}));
      setNotice(result.ok ? { kind: "success", text: "Weight corrected." } : result.fields ? null : { kind: "error", text: result.message });
      if (result.ok) { setGramsLeft(""); setReason(""); }
    });
  }

  return (
    <Section title="Correct the weight" description="Weigh the spool and take off the weight of the empty reel.">
      <form noValidate className="grid gap-4" onSubmit={(event) => { event.preventDefault(); submit(); }}>
        <div className="grid gap-4 sm:grid-cols-[9rem_1fr]">
          <Field label="Grams left now" inputMode="decimal" suffix="g" value={gramsLeft} onValueChange={setGramsLeft} error={errors.gramsLeft} />
          <Field label="Reason" placeholder="Weighed after printing" value={reason} onValueChange={setReason} error={errors.reason} />
        </div>
        {notice && <Notice kind={notice.kind}>{notice.text}</Notice>}
        <Button type="submit" variant="outline" disabled={saving} className="justify-self-start">{saving ? "Saving…" : "Save weight"}</Button>
      </form>
    </Section>
  );
}

export function ArchiveSpool({ spoolId, archived }: { spoolId: number; archived: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const run = () =>
    startSaving(async () => {
      const result = await callAction(() => (archived ? restoreSpoolAction(spoolId) : archiveSpoolAction(spoolId)));
      setError(result.ok ? null : result.message);
    });
  return (
    <div className="grid justify-items-start gap-2">
      <Button variant="outline" onClick={run} disabled={saving}>{archived ? "Restore spool" : "Archive spool"}</Button>
      <p className="text-sm text-muted-foreground">
        {archived ? "Restoring makes it available for new quotes again." : "For finished spools. It leaves new quotes, and old quotes still show it."}
      </p>
      {error && <Notice kind="error">{error}</Notice>}
    </div>
  );
}
