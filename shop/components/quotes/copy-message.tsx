"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/shop/components/ui/button";
import { Label } from "@/shop/components/ui/label";
import { Textarea } from "@/shop/components/ui/textarea";

export function CopyMessage({ message, disabled }: { message: string; disabled?: boolean }) {
  const [state, setState] = useState<"idle" | "copied" | "blocked">("idle");
  const text = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (state === "blocked") text.current?.select(); }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
      setState("copied");
      setTimeout(() => setState((now) => (now === "copied" ? "idle" : now)), 2_500);
    } catch {
      setState("blocked");
    }
  }

  return (
    <>
      <Button type="button" onClick={copy} disabled={disabled}>
        {state === "copied" ? <Check aria-hidden /> : <Copy aria-hidden />}
        <span aria-live="polite">{state === "copied" ? "Copied" : "Copy for Messenger"}</span>
      </Button>
      {state === "blocked" && !disabled && (
        <div className="grid basis-full gap-1.5">
          <Label htmlFor="message">Your browser blocked copying. Select this text and copy it yourself:</Label>
          <Textarea id="message" ref={text} readOnly value={message} rows={8} className="bg-card" />
        </div>
      )}
    </>
  );
}
