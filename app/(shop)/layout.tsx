import type { Metadata, Viewport } from "next";
import "./shop.css";

/** The shop's own frame. It shares nothing with the public site's pages, menu or colors. */
export const metadata: Metadata = { title: { default: "3D Print Shop", template: "%s | 3D Print Shop" }, robots: { index: false, follow: false }, openGraph: null, twitter: null };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function ShopRootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
