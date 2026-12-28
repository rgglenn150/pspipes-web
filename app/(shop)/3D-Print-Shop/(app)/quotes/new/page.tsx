import type { Metadata } from "next";
import { load } from "@/shop/api/backend";
import { SpoolForm } from "@/shop/components/filament/spool-form";
import { PageHeader } from "@/shop/components/page-header";
import { QuoteEditor } from "@/shop/components/quotes/quote-form";
import { RatesReminder } from "@/shop/components/quotes/rates-reminder";
import { Section } from "@/shop/components/section";

export const metadata: Metadata = { title: "New quote" };

export default async function NewQuotePage() {
  const { form, ratesToCheck } = await load("newQuote", "/quotes/form");
  return (
    <>
      <PageHeader title="New quote" />
      <RatesReminder count={ratesToCheck.length} />
      {form.spools.length === 0 ? (
        <Section title="Add a spool first" description="A quote needs a spool to know what the filament costs and how much is left.">
          <SpoolForm currencySymbol={form.currentRates.currencySymbol} />
        </Section>
      ) : (
        <QuoteEditor {...form} />
      )}
    </>
  );
}
