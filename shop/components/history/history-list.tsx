import { Link } from "@/shop/components/link";
import { formatCalendarDate } from "@/shop/domain/dates";
import { actionLabel, byDay, changeText, stockText } from "@/shop/domain/history";
import type { HistoryEntry } from "@/shop/api/types";

const PAGE_OF = { quotes: "/quotes", orders: "/orders", prints: "/orders/prints", spools: "/filament", supplies: "/supplies" } as const;

const timeOf = (date: Date, timeZone: string) => new Intl.DateTimeFormat("en-GB", { timeZone, hour: "numeric", minute: "2-digit", hour12: true }).format(date);

function Entry({ entry, timeZone }: { entry: HistoryEntry; timeZone: string }) {
  const { action, areas, name, amount, day, reason, lines, changes, open } = entry;
  const facts = [amount, day && formatCalendarDate(day), entry.addedBy && "by Claude"].filter(Boolean).join(" · ");
  const onlyItself = lines.length === 1 && lines[0].name === name;
  const content = (
    <>
      <span className="flex items-baseline justify-between gap-4">
        <span className="min-w-0 font-medium wrap-anywhere">{actionLabel(action, areas)}</span>
        <time dateTime={entry.createdAt.toISOString()} className="shrink-0 text-xs text-muted-foreground tabular-nums">{timeOf(entry.createdAt, timeZone)}</time>
      </span>
      {name && <span className="block wrap-anywhere">{name}</span>}
      {facts && <span className="block text-muted-foreground">{facts}</span>}
      {lines.map((line, index) => (
        <span key={index} className="block wrap-anywhere">
          <span className="font-medium tabular-nums">{stockText(line)}</span>{!onlyItself && ` ${line.name}`}
        </span>
      ))}
      {changes.map((change) => <span key={change.label} className="block wrap-anywhere">{changeText(change)}</span>)}
      {reason && <span className="block wrap-anywhere text-muted-foreground">{reason}</span>}
      {action === "history.began" && <span className="block text-muted-foreground">Only part of what happened before this was kept.</span>}
    </>
  );
  return (
    <li>
      {open ? <Link href={`${PAGE_OF[open.kind]}/${open.id}`} className="block px-4 py-3 hover:bg-accent/60">{content}</Link> : <div className="px-4 py-3">{content}</div>}
    </li>
  );
}

/** Newest first, under the day it happened. */
export function HistoryList({ entries, timeZone }: { entries: HistoryEntry[]; timeZone: string }) {
  return (
    <div className="grid gap-5">
      {byDay(entries, timeZone).map(({ day, entries: ofDay }) => (
        <section key={day} aria-label={day} className="grid gap-2">
          <h2 className="text-sm font-medium text-muted-foreground">{day}</h2>
          <ul className="divide-y overflow-hidden rounded-lg border bg-card text-sm">
            {ofDay.map((entry) => <Entry key={entry.id} entry={entry} timeZone={timeZone} />)}
          </ul>
        </section>
      ))}
    </div>
  );
}
