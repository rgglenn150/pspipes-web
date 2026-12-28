import { redirect } from "next/navigation";
import { SHOP } from "@/shop/address";

export default function Home() {
  redirect(`${SHOP}/quotes`);
}
