"use client";

import { cn } from "cn";
import { ClipboardList, FileText, History, Package, Settings, Spool } from "lucide-react";
import { Link } from "@/shop/components/link";
import { usePathname } from "next/navigation";
import { SHOP } from "@/shop/address";

const PAGES = [
  { href: "/quotes", label: "Quotes", icon: FileText },
  { href: "/orders", label: "Orders", icon: ClipboardList },
  { href: "/filament", label: "Filament", icon: Spool },
  { href: "/supplies", label: "Supplies", icon: Package },
  { href: "/history", label: "History", icon: History },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

export function AppShell({ shopName, children }: { shopName: string; children: React.ReactNode }) {
  const pathname = usePathname().slice(SHOP.length);
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[13rem_minmax(0,1fr)]">
      <aside className="hidden border-r bg-card md:block">
        <div className="sticky top-0 p-4">
          <p className="px-3 py-2 font-semibold wrap-anywhere">{shopName}</p>
          <nav aria-label="Main" className="mt-3 grid gap-1">
            {PAGES.map(({ href, label, icon: Icon }) => {
              const active = pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn("flex items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-foreground", active && "bg-accent font-medium text-foreground")}
                >
                  <Icon className={cn("size-4", active && "text-primary")} aria-hidden />
                  {label}
                </Link>
              );
            })}
          </nav>
        </div>
      </aside>

      <div className="min-w-0">
        <p className="truncate border-b bg-card px-4 py-3 text-sm font-semibold md:hidden">{shopName}</p>
        <main className="mx-auto w-full max-w-5xl px-4 pt-5 pb-28 md:px-8 md:pt-8 md:pb-12">{children}</main>
      </div>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden">
        {PAGES.map(({ href, label, icon: Icon }) => {
          const active = pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn("grid justify-items-center gap-1 py-2.5 text-xs text-muted-foreground", active && "font-medium text-primary")}
            >
              <Icon className="size-5" aria-hidden />
              {label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
