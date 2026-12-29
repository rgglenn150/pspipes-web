import { SHOP } from "@/shop/address";
import { ask, sessionToken } from "@/shop/api/backend";
import type { BackupFile, RestoreReport, Result } from "@/shop/api/types";
import { calendarDate } from "@/shop/domain/dates";

const PRIVATE = { "Cache-Control": "no-store" };
const goTo = (page: string) => new Response(null, { status: 303, headers: { ...PRIVATE, Location: `${SHOP}${page}` } });

/** Every record as one file. An ordinary link leads here, so a problem goes back to a page that explains it. */
export async function GET() {
  const file = await ask<BackupFile>("/backup/file", { token: await sessionToken() });
  if (!file.ok) {
    if (file.error === "signed_out") return goTo("/sign-in?next=%2Fsettings");
    return goTo(file.error === "no_access" ? "/sign-in?why=no-access" : "/settings?backup=failed");
  }
  const { madeAt, records } = file.data;
  const day = calendarDate(madeAt, records.settings[0].timeZone);
  return new Response(JSON.stringify(file.data), {
    headers: { ...PRIVATE, "Content-Type": "application/json", "Content-Disposition": `attachment; filename="3d-print-shop-backup-${day}.json"` },
  });
}

/** Passes a compressed backup file on. It isn't an ordinary save because those can't be this large. */
export async function POST(request: Request) {
  const result: Result<RestoreReport> = await ask<RestoreReport>("/backup/restore", {
    token: await sessionToken(), method: "POST", body: await request.arrayBuffer(),
    headers: { "Content-Type": "application/gzip", "Idempotency-Key": request.headers.get("Idempotency-Key") ?? "" },
  });
  return Response.json(result, { headers: PRIVATE });
}
