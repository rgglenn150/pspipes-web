import { cn } from "cn";
import { Link } from "@/shop/components/link";

/** A row of links that switch what a list shows. */
export function FilterLinks({ label, options }: { label: string; options: { label: string; href: string; active: boolean }[] }) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-1">
      {options.map((option) => (
        <Link
          key={option.label}
          href={option.href}
          aria-current={option.active ? "true" : undefined}
          className={cn("rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-accent", option.active && "bg-foreground text-background hover:bg-foreground")}
        >
          {option.label}
        </Link>
      ))}
    </nav>
  );
}
