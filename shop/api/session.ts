"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { safeNext, SHOP } from "@/shop/address";
import { ask, BACKEND, COOKIE } from "./backend";

/** As long as motoclub connect's own sign-in lasts. The backend decides; an older cookie is simply refused. */
const THIRTY_DAYS = 30 * 24 * 60 * 60;
const MIN_SECRET = 32;

export type SignInState = { message: string; email: string };

/**
 * The backend counts wrong passwords per visitor. All visitors reach it through this site, so it is told who is
 * asking, with a secret that proves the message comes from here (004 R6).
 */
async function visitor(): Promise<Record<string, string>> {
  const secret = process.env.SITE_PROXY_SECRET;
  const address = (await headers()).get("x-real-ip");
  return secret && secret.length >= MIN_SECRET && address ? { "X-Site-Client-IP": address, "X-Site-Proxy-Secret": secret } : {};
}

export async function signIn(_before: SignInState, form: FormData): Promise<SignInState> {
  const email = String(form.get("email") ?? "").trim().slice(0, 254);
  const password = String(form.get("password") ?? "").slice(0, 1000);
  const wrong = (message: string) => ({ message, email });
  if (!email || !password) return wrong("Enter your email and password.");

  let token: unknown;
  try {
    const response = await fetch(`${BACKEND}/auth/login`, {
      method: "POST", headers: { "Content-Type": "application/json", ...(await visitor()) }, body: JSON.stringify({ email, password }), cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15_000),
    });
    if (response.status === 400) return wrong("Wrong email or password.");
    if (response.status === 429) return wrong("Too many tries. Please wait 15 minutes and try again.");
    if (response.ok) token = (await response.json()).token;
  } catch {
    // Answered below, like any other answer without a token
  }
  if (typeof token !== "string") return wrong("The shop can't be reached right now. Please try again.");

  const access = await ask("/me", { token });
  if (!access.ok) return wrong(access.error === "no_access" ? "This account doesn't have access to the shop." : "The shop can't be reached right now. Please try again.");

  // Page scripts can't read it, and it is only sent to the shop's own pages, over HTTPS, from this site.
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure: true, sameSite: "lax", path: SHOP, maxAge: THIRTY_DAYS });
  redirect(`${SHOP}${safeNext(form.get("next"))}`);
}
