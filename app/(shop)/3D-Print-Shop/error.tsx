"use client";

import { useRouter } from "next/navigation";
import { startTransition } from "react";
import { EmptyState } from "@/shop/components/empty-state";
import { Button } from "@/shop/components/ui/button";

/** Used when even the menu can't be shown, for example while the backend restarts. */
export default function ShopError({ reset }: { error: Error; reset: () => void }) {
  const router = useRouter();
  return (
    <main role="alert" className="mx-auto max-w-lg p-6">
      <EmptyState title="The shop can't be reached right now" action={<Button onClick={() => startTransition(() => { router.refresh(); reset(); })}>Try again</Button>}>
        Your saved records have not been changed. This usually passes within a minute.
      </EmptyState>
    </main>
  );
}
