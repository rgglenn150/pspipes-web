"use client";

import { useRouter } from "next/navigation";
import { startTransition } from "react";
import { EmptyState } from "@/shop/components/empty-state";
import { Button } from "@/shop/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const router = useRouter();
  const retry = () => startTransition(() => { router.refresh(); reset(); });
  return (
    <div role="alert">
      <EmptyState title="This page couldn't be opened" action={<Button onClick={retry}>Try again</Button>}>
        The shop can&apos;t be reached right now. Your saved records have not been changed.
      </EmptyState>
    </div>
  );
}
