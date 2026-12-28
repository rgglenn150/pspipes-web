"use client";

import { useState } from "react";
import { cancelPrintAction } from "@/shop/api/saves";
import { Notice } from "@/shop/components/notice";
import { CancelRecord } from "@/shop/components/orders/cancel-record";
import { Button } from "@/shop/components/ui/button";

export function CancelPrint({ id, cancelled }: { id: number; cancelled: boolean }) {
  const [full, setFull] = useState<string[]>([]);
  return (
    <div className="grid justify-items-start gap-2">
      {!cancelled && (
        <CancelRecord
          trigger={<Button type="button" variant="outline">Cancel this print</Button>} title="Cancel this print?" confirm="Cancel print"
          description="For a print logged by mistake. Its filament and supplies are put back, and its pieces no longer count. If the print failed, keep it: that filament is really gone."
          action={(input) => cancelPrintAction(id, input)} onDone={(result) => setFull(result.spoolsAlreadyFull)}
        />
      )}
      {full.length > 0 && <Notice kind="warning">{full.join(", ")}: filled up to a full spool only. Weigh it to be sure.</Notice>}
    </div>
  );
}
