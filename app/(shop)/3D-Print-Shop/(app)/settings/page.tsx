import type { Metadata } from "next";
import { load } from "@/shop/api/backend";
import { SHOP } from "@/shop/address";
import { Button } from "@/shop/components/ui/button";
import { PageHeader } from "@/shop/components/page-header";
import { RatesForm, ShopForm } from "@/shop/components/settings/settings-form";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { settings } = await load("settings", "/settings");
  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid max-w-3xl gap-5">
        <ShopForm settings={settings} />
        <RatesForm settings={settings} />
        <form action={`${SHOP}/sign-out`} method="post"><Button type="submit" variant="outline">Sign out on this device</Button></form>
      </div>
    </>
  );
}
