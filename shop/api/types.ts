import type { DetailChange, HistoryAction, HistoryArea, StockLine } from "@/shop/domain/history";
import type { Balance, OrderStage } from "@/shop/domain/orders";
import type { CopiedRates, Rates } from "@/shop/domain/pricing";
import type { QuoteStatus } from "@/shop/domain/quote-status";

/** What the backend sends and expects: 004's contract, in motoclub-connect-backend shop/. Money is in centavos, weight in hundredths of a gram, supplies in hundredths. */

export type Failure = {
  ok: false;
  error: "invalid" | "not_found" | "locked" | "not_allowed" | "count_too_low" | "failed" | "signed_out" | "no_access" | "too_large" | "too_many" | "unavailable";
  message: string;
  fields?: Record<string, string>;
};
export type Result<T> = { ok: true; data: T } | Failure;

type Unit = "piece" | "meter";
export type CustomerSuggestion = { id: number; name: string; contactLink: string | null };

export type Settings = Rates & {
  id: number; shopName: string; printerName: string; currencySymbol: string; timeZone: string; packagingPerPiece: number; lowStockLevel: number; ratesToCheck: string[];
};

export type Spool = { id: number; material: string; color: string; colorHex: string | null; brand: string | null; price: number; netWeight: number; archivedAt: Date | null; createdAt: Date; gramsLeft: number; low: boolean };
export type Movement = { id: number; spoolId: number; kind: "opening" | "print" | "correction"; change: number; reason: string | null; printId: number | null; createdAt: Date };
export type Supply = {
  id: number; name: string; group: string | null; unit: Unit; packPrice: number; packSize: number; lowLevel: number | null; buyingLink: string | null;
  archivedAt: Date | null; createdAt: Date; amountLeft: number; low: boolean;
};
export type SupplyMovement = {
  id: number; supplyId: number; kind: "opening" | "purchase" | "used" | "correction"; change: number; reason: string | null;
  packs: number | null; packSize: number | null; packPrice: number | null; printId: number | null; createdAt: Date;
};

type QuoteFilament = { spoolId: number; gramsPerPiece: number; spoolLabel: string; spoolPrice: number; spoolNetWeight: number; cost: number };
type QuoteSupply = { supplyId: number; amountPerPiece: number; name: string; unit: Unit; packPrice: number; packSize: number; cost: number };
export type QuoteDetail = Rates & Added & {
  id: number; customerId: number; title: string; notes: string | null; status: QuoteStatus; quantity: number; printMinutes: number; designMinutes: number; finishingMinutes: number; packagingPerPiece: number;
  currencySymbol: string; filamentCost: number; electricityCost: number; wearCost: number; failureCost: number; suppliesCost: number; packagingCost: number; productionCost: number; timeCost: number;
  totalCost: number; beforeRounding: number; minimumUsed: boolean; suggestedPrice: number; finalPrice: number; createdAt: Date; updatedAt: Date; sentAt: Date | null; decidedAt: Date | null;
  customer: CustomerSuggestion & { createdAt: Date }; filaments: QuoteFilament[]; supplies: QuoteSupply[];
};
export type QuoteSummary = Pick<QuoteDetail, "id" | "title" | "status" | "finalPrice" | "currencySymbol" | "createdAt"> & { customerName: string };

/** Only on what Claude added with the owner's key. */
type Added = { addedBy?: "chat" };
type Cancelled = { cancelledAt: Date | null; cancelReason: string | null };
export type Print = Cancelled & Added & {
  id: number; orderId: number | null; title: string; printedOn: string; good: number; failed: number; printMinutes: number; wentWrong: string | null; currencySymbol: string;
  filamentCost: number; electricityCost: number; wearCost: number; suppliesCost: number; totalCost: number; createdAt: Date;
};
export type PrintDetail = Print & {
  filaments: { spoolId: number; grams: number; spoolLabel: string; cost: number }[];
  supplies: { supplyId: number; amount: number; name: string; unit: Unit; cost: number }[];
};
export type Payment = Cancelled & { id: number; orderId: number; kind: "received" | "returned"; amount: number; paidOn: string; method: string | null; createdAt: Date };
type Order = { id: number; quoteId: number; stage: OrderStage; dueDate: string | null; notes: string | null; createdAt: Date };
export type OrderDetail = Order & { quote: QuoteDetail; prints: Print[]; payments: Payment[]; good: number; balance: Balance };
export type OrderSummary = Pick<Order, "id" | "stage" | "dueDate"> & { title: string; customerName: string; quantity: number; good: number; price: number; currencySymbol: string; balance: Balance };
export type OrderView = "open" | "delivered" | "cancelled" | "unpaid";

export type SpoolChoice = { id: number; label: string; price: number; netWeight: number; gramsLeft: number; archived: boolean };
export type SupplyChoice = { id: number; name: string; unit: Unit; packPrice: number; packSize: number; amountLeft: number; archived: boolean };
type Choices = { spools: SpoolChoice[]; supplies: SupplyChoice[] };
type QuoteFormData = Choices & { currentRates: CopiedRates; defaultPackaging: number };

/** `on`: the server is set up for daily copies. `late`: the last one is more than 2 days old. */
export type BackupStatus = { on: boolean; empty: boolean; lastAt: Date | null; late: boolean; failed: boolean };
export type KeyStatus = { madeAt: Date; lastUsedAt: Date | null };
type BackupTotals = {
  counts: Record<"quotes" | "orders" | "prints" | "payments" | "spools" | "supplies", number>;
  quotePrices: number; received: number; returned: number; cancelledPayments: number; printCosts: number; gramsLeft: Record<string, number>; suppliesLeft: Record<string, number>;
};
export type BackupFile = { madeAt: Date; totals: BackupTotals; records: { settings: Settings[] } };
export type RestoreReport = { madeAt: string; totals: BackupTotals };

/** Something that happened. `open` is the record to show, when it still exists. `day` is a print's or payment's own date. */
export type HistoryEntry = {
  id: number; createdAt: Date; action: HistoryAction; areas: HistoryArea[]; open: { kind: "quotes" | "orders" | "prints" | "spools" | "supplies"; id: number } | null;
  name: string | null; amount: string | null; day: string | null; reason: string | null; lines: StockLine[]; changes: DetailChange[]; earlier: boolean; addedBy: "chat" | null;
};

/** What each page gets, in one request. */
export type Pages = {
  me: { shopName: string };
  /** Without `backup` or `key` when the backend is a version from before them. */
  settings: { settings: Settings; backup?: BackupStatus; key?: KeyStatus | null };
  quotes: { quotes: QuoteSummary[]; timeZone: string };
  newQuote: { form: QuoteFormData; ratesToCheck: string[] };
  quote: { quote: QuoteDetail; order: { id: number; stage: OrderStage; empty: boolean } | null; form: QuoteFormData | null; shopName: string; ratesToCheck: string[] };
  filament: { spools: Spool[]; currencySymbol: string };
  spool: { spool: Spool & { history: Movement[] }; currencySymbol: string; timeZone: string };
  supplies: { supplies: Supply[]; inUse: number; groups: string[]; currencySymbol: string };
  supply: { supply: Supply & { history: SupplyMovement[] }; groups: string[]; currencySymbol: string; timeZone: string };
  orders: { orders: OrderSummary[]; owed: number; hasOrders: boolean; currencySymbol: string; today: string };
  order: Choices & { order: OrderDetail; today: string };
  prints: Choices & { prints: (Print & { grams: number })[]; today: string };
  print: { print: PrintDetail };
  history: { entries: HistoryEntry[]; older: number | null; timeZone: string };
};

/** What the forms send. The backend checks everything again. */
export type SettingsInput = Partial<Omit<Settings, "id" | "ratesToCheck" | "printerName" | "timeZone">>;
export type SpoolDetailsInput = Pick<Spool, "material" | "color" | "colorHex" | "brand" | "price" | "netWeight">;
export type NewSpoolInput = SpoolDetailsInput & { gramsLeft?: number | null };
export type CorrectionInput = { gramsLeft: number; reason: string };
export type SupplyDetailsInput = Pick<Supply, "name" | "group" | "packPrice" | "packSize" | "lowLevel" | "buyingLink">;
export type NewSupplyInput = SupplyDetailsInput & { unit: Unit; amountLeft?: number | null };
export type SupplyPurchaseInput = { packs: number; packSize: number; packPrice: number };
export type SupplyUseInput = { amount: number; reason: string };
export type SupplyCountInput = { amountLeft: number; reason: string };
export type QuoteInput = Pick<QuoteDetail, "title" | "quantity" | "printMinutes" | "designMinutes" | "finishingMinutes" | "packagingPerPiece"> & {
  id: number | null; customer: { id: number } | { name: string; contactLink?: string | null }; notes?: string | null;
  filaments: Pick<QuoteFilament, "spoolId" | "gramsPerPiece">[]; supplies?: Pick<QuoteSupply, "supplyId" | "amountPerPiece">[]; finalPrice: number | null; rates: "keep" | "current";
};
export type OrderDetailsInput = { dueDate: string | null; notes: string | null };
export type CancelInput = { reason: string };
export type PrintInput = {
  requestKey: string; orderId: number | null; title?: string | null; printedOn: string; good: number; failed: number; printMinutes: number; wentWrong?: string | null;
  filaments: { spoolId: number; grams: number }[]; supplies?: { supplyId: number; amount: number }[]; countIsWrong?: boolean;
};
export type PaymentInput = Pick<Payment, "orderId" | "kind" | "amount" | "paidOn"> & { requestKey: string; method?: string | null };
