import { load } from "@/shop/api/backend";
import { AppShell } from "@/shop/components/app-shell";

/** Nothing of the shop is shown before the backend has said that this account may see it. */
export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const { shopName } = await load("me", "/me");
  return <AppShell shopName={shopName}>{children}</AppShell>;
}
