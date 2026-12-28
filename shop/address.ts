/** Where the shop lives on this site. Its pages use short addresses such as /quotes; links add this in front. */
export const SHOP = "/3D-Print-Shop";

/** The part after the shop's own address, or the first page when it isn't a plain page address. */
export function safeNext(next: unknown): string {
  return typeof next === "string" && /^\/(?!sign-in|sign-out)[a-z0-9/-]*(\?[\w=&%+.-]*)?$/i.test(next) && !next.includes("//") ? next : "/quotes";
}
