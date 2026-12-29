import type { Metadata } from "next";
import { Fragment } from "react";
import { load } from "@/shop/api/backend";
import { SHOP } from "@/shop/address";
import { Button } from "@/shop/components/ui/button";
import { PageHeader } from "@/shop/components/page-header";
import { Backup } from "@/shop/components/settings/backup";
import { ClaudeKey } from "@/shop/components/settings/claude-key";
import { RatesForm, ShopForm } from "@/shop/components/settings/settings-form";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ backup?: string | string[] }> }) {
  const { backup: download } = await searchParams;
  const { settings, backup, key } = await load("settings", "/settings");
  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid max-w-3xl gap-5">
        {/* A restore brings its own settings, so the forms start over when the shop stops being empty. */}
        <Fragment key={String(backup?.empty)}>
          <ShopForm settings={settings} />
          <RatesForm settings={settings} />
        </Fragment>
        {backup && <Backup backup={backup} settings={settings} downloadFailed={download === "failed"} />}
        {key !== undefined && <ClaudeKey status={key} timeZone={settings.timeZone} />}
        <form action={`${SHOP}/sign-out`} method="post"><Button type="submit" variant="outline">Sign out on this device</Button></form>
      </div>
    </>
  );
}
