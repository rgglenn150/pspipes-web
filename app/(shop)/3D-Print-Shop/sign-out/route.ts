import { cookies } from "next/headers";
import { SHOP } from "@/shop/address";
import { COOKIE } from "@/shop/api/backend";

/** An ordinary form post, so the browser leaves the page and forgets what was shown. */
export async function POST() {
  (await cookies()).delete({ name: COOKIE, path: SHOP });
  return new Response(null, { status: 303, headers: { Location: `${SHOP}/sign-in` } });
}
