import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { ImageProtect } from "@/components/layout/image-protect";
import { GoogleAnalytics } from "@/components/analytics/google-analytics";
import "./globals.css";
import { absoluteUrl, baseKeywords, siteDescription, siteUrl } from "@/lib/seo";

const googleVerification = process.env.GOOGLE_SITE_VERIFICATION;
const naverVerification = process.env.NAVER_SITE_VERIFICATION;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "C.Y 부동산 | 송파구 사무실·상가 임대 전문",
    template: "%s | CY 부동산",
  },
  description: siteDescription,
  keywords: baseKeywords,
  alternates: {
    canonical: "/",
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
  openGraph: {
    type: "website",
    locale: "ko_KR",
    siteName: "C.Y 부동산",
    title: "C.Y 부동산 | 송파구 사무실·상가 임대 전문",
    description: siteDescription,
    url: absoluteUrl("/"),
    images: [
      {
        url: "/images/office-hero.png",
        width: 1536,
        height: 1024,
        alt: "송파구 사무실·상가 임대 전문 C.Y 부동산",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "C.Y 부동산 | 송파구 사무실·상가 임대 전문",
    description: siteDescription,
    images: ["/images/office-hero.png"],
  },
  applicationName: "C.Y 부동산",
  ...(googleVerification || naverVerification
    ? {
        verification: {
          ...(googleVerification ? { google: googleVerification } : {}),
          ...(naverVerification
            ? { other: { "naver-site-verification": naverVerification } }
            : {}),
        },
      }
    : {}),
  appleWebApp: {
    capable: true,
    title: "C.Y 부동산",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/icons/cy-app-icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/cy-app-icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/icons/cy-app-icon-192.png", sizes: "192x192", type: "image/png" },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: "#26221F",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body>
        {children}
        <ImageProtect />
        <GoogleAnalytics />
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
