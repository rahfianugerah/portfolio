import React from "react";
import { SITE_URL } from "@/data/site";
import { getProfile } from "@/lib/content";
import { cn } from "@/lib/utils";

import type { Metadata } from "next";

import { Inter as FontSans, Montserrat, Source_Code_Pro } from "next/font/google";

const inter = FontSans({
  subsets: ["latin", "latin-ext"],
  weight: ["300", "400", "500", "600", "700", "800"],
  variable: "--font-inter",
  display: "swap",
});

const sourceCodePro = Source_Code_Pro({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-source-code",
  fallback: ["monospace"],
  display: "swap",
});

// Only a project's byline is set in it, through ProjectTitle.
const montserrat = Montserrat({
  subsets: ["latin", "latin-ext"],
  weight: ["500"],
  variable: "--font-montserrat",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const profile = await getProfile();
  const description = profile?.role ?? "";

  return {
    metadataBase: new URL(SITE_URL),

    title: {
      default: "Rahfi's Portfolio",
      template: "%s | Rahfi's Portfolio",
    },

    description: description,
    keywords: [
      "Software Engineer",
      "Back-End Engineer",
      "Machine Learning",
      "AI Engineer",
      "Full-Stack Developer"
    ],
    applicationName: "Rahfi's Portfolio",
    authors: [{ name: "Naufal Rahfi Anugerah" }],
    creator: "Naufal Rahfi Anugerah",
    publisher: "Naufal Rahfi Anugerah",
    category: "technology",

    // The site has no icon, on purpose. An empty data URL is what stops a browser asking for
    // /favicon.ico anyway and a search engine caching whatever once answered there.
    icons: { icon: "data:," },

    alternates: {
      canonical: SITE_URL,
    },

    openGraph: {
      title: "Rahfi's Portfolio",
      siteName: "Rahfi's Portfolio",
      description: description,
      url: SITE_URL,
      locale: "en_US",
      type: "website",
    },

    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-video-preview": -1,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },

    verification: {
      google: "EvP71bUHU3ORlnwhyZejeRssEjrSUOMg3teDGnmd13g",
    },
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={cn(sourceCodePro.variable, inter.variable, montserrat.variable)} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font -- the rule is a
            Pages Router rule; in the App Router a <link> here is hoisted into every
            document, which is exactly what a site-wide font needs. */}
        <link
          href="https://fonts.googleapis.com/css2?family=Google+Sans:ital,wght@0,400..700;1,400..700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans">{children}</body>
    </html>
  );
}