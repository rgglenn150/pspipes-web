import type { Result } from "@/shop/api/types";

/** Runs a form action. If the site cannot be reached, that comes back as an ordinary failure, so what was typed stays on the screen. */
export async function callAction<T>(action: () => Promise<Result<T>>): Promise<Result<T>> {
  try {
    return await action();
  } catch {
    return { ok: false, error: "failed", message: "The shop can't be reached right now, so this may not be saved. What you typed is still here. Try again: it won't be saved twice." };
  }
}
