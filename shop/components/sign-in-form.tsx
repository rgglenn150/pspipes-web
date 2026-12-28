"use client";

import { useActionState } from "react";
import { signIn } from "@/shop/api/session";
import { Notice } from "./notice";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";

export function SignInForm({ next, message }: { next: string; message: string }) {
  const [state, action, busy] = useActionState(signIn, { message, email: "" });
  return (
    <form action={action} className="grid gap-4 rounded-lg border bg-card p-4">
      <input type="hidden" name="next" value={next} />
      <div className="grid gap-1.5">
        <Label htmlFor="email">Email</Label>
        <Input key={state.email} id="email" name="email" type="email" autoComplete="username" defaultValue={state.email} required />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="password">Password</Label>
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      {state.message && !busy && <Notice kind="error">{state.message}</Notice>}
      <Button type="submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</Button>
    </form>
  );
}
