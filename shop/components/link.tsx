import NextLink from "next/link";
import type { ComponentProps } from "react";
import { SHOP } from "@/shop/address";

/** A link inside the shop: href="/quotes" opens /3D-Print-Shop/quotes. */
export function Link({ href, ...props }: Omit<ComponentProps<typeof NextLink>, "href"> & { href: string }) {
  return <NextLink href={`${SHOP}${href}`} {...props} />;
}
