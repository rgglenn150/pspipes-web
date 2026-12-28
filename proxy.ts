import { NextResponse, type NextRequest } from "next/server";
import { SHOP } from "@/shop/address";

/** Runs for the 3D print shop only, in any spelling. No other page passes through here. */
export const config = { matcher: ["/:shop(3[dD]-[pP][rR][iI][nN][tT]-[sS][hH][oO][pP])/:path*"] };

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const page = pathname.slice(SHOP.length);
  if (!pathname.startsWith(SHOP)) {
    const url = request.nextUrl.clone();
    url.pathname = `${SHOP}${page}`;
    return NextResponse.redirect(url, 308);
  }
  // Lets the sign-in page bring the owner back to the page they asked for.
  const headers = new Headers(request.headers);
  headers.set("x-shop-page", `${page}${search}`);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "same-origin");
  return response;
}
