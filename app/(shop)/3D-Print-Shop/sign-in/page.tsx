import type { Metadata } from "next";
import { safeNext } from "@/shop/address";
import { SignInForm } from "@/shop/components/sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: PageProps<"/3D-Print-Shop/sign-in">) {
  const { next, why } = await searchParams;
  return (
    <main className="mx-auto grid min-h-dvh max-w-sm content-center gap-5 p-4">
      <div>
        <h1 className="text-2xl font-semibold">Sign in</h1>
        <p className="mt-1 text-sm text-muted-foreground">Use your MotoClub Connect email and password.</p>
      </div>
      <SignInForm next={safeNext(next)} message={why === "no-access" ? "This account doesn't have access to the shop." : ""} />
    </main>
  );
}
