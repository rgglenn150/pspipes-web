import type { Metadata } from "next";
import SiteFrame from "./_components/SiteFrame";

// app/opengraph-image.tsx. Named here because Next.js only adds it by itself to a site with one layout.
const image = { url: '/opengraph-image', width: 1200, height: 630, type: 'image/png', alt: 'Ruben Glenn Madredano — Senior Software Engineer' };

export const metadata: Metadata = {
  metadataBase: new URL('https://www.pspipes.net'),
  title: "Ruben Glenn Madredano | Senior Software Engineer",
  description: "Senior Full Stack Engineer with 10+ years of experience. Creator of MotoClub Connect and BadgeHero. Expert in Node.js, Angular, Next.js, and Ionic.",
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: "Ruben Glenn Madredano | Senior Software Engineer",
    description: "Senior Full Stack Engineer with 10+ years of experience. Creator of MotoClub Connect and BadgeHero.",
    url: 'https://www.pspipes.net',
    siteName: 'pspipes',
    locale: 'en_US',
    type: 'website',
    images: [image],
  },
  twitter: {
    card: 'summary_large_image',
    title: "Ruben Glenn Madredano | Senior Software Engineer",
    description: "Senior Full Stack Engineer with 10+ years of experience. Creator of MotoClub Connect and BadgeHero.",
  },
};

export default SiteFrame;
