import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Geist, EB_Garamond, Fredoka } from "next/font/google";
import { brand } from "@/config/brand";
import "./globals.css";
import { cn } from "@/lib/utils";
import { QueryProvider } from "@/providers/QueryProvider";
import { MotionProvider } from "@/components/ui/MotionPrimitives";
import { Toaster } from 'sonner';

const geist = Geist({ subsets: ['latin'], variable: '--font-sans' });

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const ebGaramond = EB_Garamond({
  variable: "--font-eb-garamond",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
});

const fredoka = Fredoka({
  variable: "--font-fredoka",
  subsets: ["latin"],
  weight: ["600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(brand.siteUrl),
  title: {
    template: brand.metaTitleTemplate,
    default: `${brand.name} — ${brand.tagline}`,
  },
  description: brand.description,
  keywords: [
    "Naijahands",
    "Buy Naija",
    "Made in Nigeria",
    "Nigerian marketplace",
    "Nigerian businesses",
    "Naijahands marketplace",
    "online shopping Nigeria",
    "verified Nigerian merchants",
  ],
  authors: [{ name: brand.name, url: brand.siteUrl }],
  creator: brand.name,
  publisher: brand.legalName,
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_NG",
    url: brand.siteUrl,
    siteName: brand.name,
    title: `${brand.name} — ${brand.tagline}`,
    description: brand.description,
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: `${brand.name} — ${brand.tagline}`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${brand.name} — ${brand.tagline}`,
    description: brand.description,
    images: ["/opengraph-image"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      name: brand.name,
      legalName: brand.legalName,
      url: brand.siteUrl,
      logo: `${brand.siteUrl}${brand.logo.full}`,
      sameAs: Object.values(brand.socialLinks),
      contactPoint: {
        "@type": "ContactPoint",
        email: brand.supportEmail,
        contactType: "customer service",
        areaServed: "NG",
      },
    },
    {
      "@type": "WebSite",
      name: brand.name,
      url: brand.siteUrl,
      description: brand.description,
      potentialAction: {
        "@type": "SearchAction",
        target: `${brand.siteUrl}/shop?search={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={cn(
        "h-full scroll-smooth",
        "antialiased",
        inter.variable,
        ebGaramond.variable,
        fredoka.variable,
        jetbrainsMono.variable,
        "font-sans",
        geist.variable,
      )}
    >
      <body suppressHydrationWarning className="min-h-full flex flex-col bg-bg text-text">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <QueryProvider>
          <MotionProvider>
            {children}
            <Toaster richColors position="top-right" />
          </MotionProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
