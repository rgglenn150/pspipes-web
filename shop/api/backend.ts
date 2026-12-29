import "server-only";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { SHOP } from "@/shop/address";
import type { Failure, Pages, Result } from "./types";

/**
 * The only way from this site to the shop's records. It runs on the server, so the browser never sees the
 * sign-in token or talks to the backend itself.
 */
export const BACKEND = process.env.SHOP_API_URL || "https://moto-api.pspipes.net/api";
export const COOKIE = "shop_session";
const TIME_LIMIT = 15_000;

const UNAVAILABLE: Failure = {
  ok: false, error: "unavailable",
  message: "The shop can't be reached right now, so this may not be saved. What you typed is still here. Try again: it won't be saved twice.",
};
const SIGNED_OUT = "You're signed out, so nothing was saved. Open the shop in another tab, sign in there, then try again here.";

/** Every time the backend sends ends in "At", for example createdAt. */
const withDates = (key: string, value: unknown) => (typeof value === "string" && key.endsWith("At") ? new Date(value) : value);

export async function ask<T>(path: string, { token, ...init }: { token: string | undefined; method?: string; body?: string | ArrayBuffer; headers?: Record<string, string> }): Promise<Result<T>> {
  if (!token) return { ok: false, error: "signed_out", message: SIGNED_OUT };
  try {
    const response = await fetch(`${BACKEND}/3d-print-shop${path}`, {
      ...init, headers: { "Content-Type": "application/json", ...init.headers, Authorization: `Bearer ${token}` }, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(TIME_LIMIT),
    });
    const result = JSON.parse(await response.text(), withDates) as Result<T>;
    // Anything that isn't the shop's own answer, such as an error page of the server in between
    return typeof result?.ok === "boolean" ? result : UNAVAILABLE;
  } catch {
    return UNAVAILABLE;
  }
}

export const sessionToken = async () => (await cookies()).get(COOKIE)?.value;

/** What a page shows. Without a sign-in or access it goes to the sign-in page, and any other problem shows the error page. */
export async function load<K extends keyof Pages>(_page: K, path: string, search: Record<string, string | undefined> = {}): Promise<Pages[K]> {
  const query = new URLSearchParams(Object.entries(search).flatMap(([key, value]) => (value ? [[key, value]] : []))).toString();
  const result = await ask<Pages[K]>(query ? `${path}?${query}` : path, { token: await sessionToken() });
  if (result.ok) return result.data;
  if (result.error === "not_found") notFound();
  if (result.error === "no_access") redirect(`${SHOP}/sign-in?why=no-access`);
  if (result.error === "signed_out") {
    const next = (await headers()).get("x-shop-page");
    redirect(`${SHOP}/sign-in${next ? `?${new URLSearchParams({ next })}` : ""}`);
  }
  throw new Error(`The shop's backend answered: ${result.error}`);
}

/** The record number in an address, or the "not found" page. */
export function numberFrom(id: string): number {
  if (!/^[1-9]\d{0,14}$/.test(id)) notFound();
  return Number(id);
}

export async function send<T>(key: string, method: "POST" | "PUT" | "PATCH" | "DELETE", path: string, body?: unknown): Promise<Result<T>> {
  if (!/^[\w-]{1,100}$/.test(key)) return { ok: false, error: "invalid", message: "This save has no key, so it was refused." };
  const result = await ask<T>(path, { token: await sessionToken(), method, headers: { "Idempotency-Key": key }, body: JSON.stringify(body ?? {}) });
  return !result.ok && result.error === "signed_out" ? { ...result, message: SIGNED_OUT } : result;
}
