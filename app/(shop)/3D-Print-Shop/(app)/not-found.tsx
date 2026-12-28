import { Link } from "@/shop/components/link";
import { EmptyState } from "@/shop/components/empty-state";
import { Button } from "@/shop/components/ui/button";

export default function NotFound() {
  return (
    <EmptyState title="Nothing here" action={<Button asChild><Link href="/quotes">Go to quotes</Link></Button>}>
      It may have been deleted, or the address is wrong.
    </EmptyState>
  );
}
