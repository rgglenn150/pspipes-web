"use server";

import { revalidatePath } from "next/cache";
import { SHOP } from "@/shop/address";
import type { OrderStage } from "@/shop/domain/orders";
import type { QuoteStatus } from "@/shop/domain/quote-status";
import { ask, send, sessionToken } from "./backend";
import type {
  CancelInput, CorrectionInput, CustomerSuggestion, NewSpoolInput, NewSupplyInput, OrderDetailsInput, PaymentInput, PrintInput, QuoteInput, Result, SettingsInput, SpoolDetailsInput,
  SupplyCountInput, SupplyDetailsInput, SupplyPurchaseInput, SupplyUseInput,
} from "./types";

/**
 * Everything the screens can change. Use them through saves.ts, which adds the key.
 * Access and every value are checked by the backend, not here. Anyone can call these, signed in or not.
 */
async function save<T>(...args: Parameters<typeof send>): Promise<Result<T>> {
  const result = await send<T>(...args);
  if (result.ok) revalidatePath(SHOP, "layout");
  return result;
}
/** Only a whole number may become part of an address. */
async function saveOne<T>(key: string, method: "POST" | "PUT" | "PATCH" | "DELETE", kind: string, id: number, action = "", body?: unknown): Promise<Result<T>> {
  if (!Number.isSafeInteger(id) || id < 1) return { ok: false, error: "not_found", message: "This no longer exists." };
  return save<T>(key, method, `/${kind}/${id}${action}`, body);
}
type Id = { id: number };

/** Not a normal save: the backend must not keep the answer. Asking twice only makes the first key useless. */
async function changeKey<T>(method: "POST" | "DELETE"): Promise<Result<T>> {
  const result = await ask<T>("/key", { token: await sessionToken(), method });
  if (result.ok) revalidatePath(`${SHOP}/settings`);
  return result;
}
export const makeKey = async () => changeKey<{ key: string }>("POST");
export const endKey = async () => changeKey<null>("DELETE");

export const saveSettings = async (key: string, input: SettingsInput) => save<null>(key, "PATCH", "/settings", input);

export const saveQuote = async (key: string, { id, ...input }: QuoteInput) =>
  id === null ? save<Id>(key, "POST", "/quotes", input) : saveOne<Id>(key, "PUT", "quotes", id, "", input);
export const setQuoteStatus = async (key: string, id: number, status: QuoteStatus) => saveOne<null>(key, "POST", "quotes", id, "/status", { status });
export const undoQuoteDecision = async (key: string, id: number) => saveOne<null>(key, "POST", "quotes", id, "/undo");
export const deleteQuote = async (key: string, id: number) => saveOne<null>(key, "DELETE", "quotes", id);
export async function suggestCustomersAction(text: string): Promise<CustomerSuggestion[]> {
  if (typeof text !== "string") return [];
  const found = await ask<{ customers: CustomerSuggestion[] }>(`/customers?${new URLSearchParams({ search: text.slice(0, 120) })}`, { token: await sessionToken() });
  return found.ok ? found.data.customers : [];
}

export const addSpool = async (key: string, input: NewSpoolInput) => save<Id>(key, "POST", "/filament", input);
export const editSpool = async (key: string, id: number, input: SpoolDetailsInput) => saveOne<null>(key, "PUT", "filament", id, "", input);
export const correctSpool = async (key: string, id: number, input: CorrectionInput) => saveOne<null>(key, "POST", "filament", id, "/correct", input);
export const archiveSpool = async (key: string, id: number) => saveOne<null>(key, "POST", "filament", id, "/archive");
export const restoreSpool = async (key: string, id: number) => saveOne<null>(key, "POST", "filament", id, "/restore");

export const addSupply = async (key: string, input: NewSupplyInput) => save<Id>(key, "POST", "/supplies", input);
export const editSupply = async (key: string, id: number, input: SupplyDetailsInput) => saveOne<null>(key, "PUT", "supplies", id, "", input);
export const buySupply = async (key: string, id: number, input: SupplyPurchaseInput) => saveOne<null>(key, "POST", "supplies", id, "/buy", input);
export const recordUse = async (key: string, id: number, input: SupplyUseInput) => saveOne<null>(key, "POST", "supplies", id, "/use", input);
export const correctSupply = async (key: string, id: number, input: SupplyCountInput) => saveOne<null>(key, "POST", "supplies", id, "/count", input);
export const archiveSupply = async (key: string, id: number) => saveOne<null>(key, "POST", "supplies", id, "/archive");
export const restoreSupply = async (key: string, id: number) => saveOne<null>(key, "POST", "supplies", id, "/restore");

export const createOrder = async (key: string, quoteId: number) => save<Id>(key, "POST", "/orders", { quoteId });
export const editOrder = async (key: string, id: number, input: OrderDetailsInput) => saveOne<null>(key, "PATCH", "orders", id, "", input);
export const setOrderStage = async (key: string, id: number, stage: OrderStage) => saveOne<null>(key, "POST", "orders", id, "/stage", { stage });
export const logPrint = async (key: string, input: PrintInput) => save<Id>(key, "POST", "/prints", input);
export const cancelPrint = async (key: string, id: number, input: CancelInput) => saveOne<{ spoolsAlreadyFull: string[] }>(key, "POST", "prints", id, "/cancel", input);
export const recordPayment = async (key: string, input: PaymentInput) => save<Id>(key, "POST", "/payments", input);
export const cancelPayment = async (key: string, id: number, input: CancelInput) => saveOne<null>(key, "POST", "payments", id, "/cancel", input);
