"use client";

import { useState, useTransition } from "react";
import { archiveSupplyAction, restoreSupplyAction } from "@/shop/api/saves";
import { callAction } from "@/shop/components/call-action";
import { Notice } from "@/shop/components/notice";
import { Button } from "@/shop/components/ui/button";

export function ArchiveSupply({ id, archived }: { id: number; archived: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const run = () =>
    startSaving(async () => {
      const result = await callAction(() => (archived ? restoreSupplyAction(id) : archiveSupplyAction(id)));
      setError(result.ok ? null : result.message);
    });
  return (
    <div className="grid justify-items-start gap-2">
      <Button variant="outline" onClick={run} disabled={saving}>{archived ? "Restore supply" : "Archive supply"}</Button>
      <p className="text-sm text-muted-foreground">
        {archived ? "Restoring makes it available for new quotes again." : "For things you no longer use. It leaves new quotes, and old quotes still show it."}
      </p>
      {error && <Notice kind="error">{error}</Notice>}
    </div>
  );
}
