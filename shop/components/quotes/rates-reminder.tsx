import { Link } from "@/shop/components/link";
import { Notice } from "@/shop/components/notice";

export function RatesReminder({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <Notice kind="warning" className="mb-5">
      {count === 1 ? "1 rate is still a guess" : `${count} rates are still guesses`}, so prices may be off.{" "}
      <Link href="/settings" className="font-medium underline underline-offset-2">Check your rates</Link>
    </Notice>
  );
}
