import type { Metadata, Viewport } from "next";
import { Nunito, Plus_Jakarta_Sans } from "next/font/google";
import "katex/dist/katex.min.css";
import { MOBILE_CLIENT_INIT_SCRIPT } from "@/lib/mobile-client";
import "./globals.css";

const nunito = Nunito({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-nunito",
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fcfdff" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1120" },
  ],
};

export const metadata: Metadata = {
  title: "Cleo — Friendly AI Companion for Kids",
  description:
    "A welcoming, playful, and kid-safe AI companion for chatting, stories, and curiosity.",
  appleWebApp: {
    capable: true,
    title: "Cleo",
    statusBarStyle: "default",
  },
};

const COLOR_SCHEME_INIT_SCRIPT = `try{var t=localStorage.getItem("color-scheme");if(t==="light"||t==="dark"){var m=document.querySelector('meta[name="color-scheme"]');if(m)m.content=t;}}catch{}`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${nunito.variable} ${plusJakartaSans.variable}`}
      suppressHydrationWarning
    >
      <head>
        <meta
          name="color-scheme"
          content="light dark"
          suppressHydrationWarning
        />
        <script
          dangerouslySetInnerHTML={{ __html: COLOR_SCHEME_INIT_SCRIPT }}
        />
        <script
          dangerouslySetInnerHTML={{ __html: MOBILE_CLIENT_INIT_SCRIPT }}
        />
      </head>
      <body className="min-h-screen bg-cleo-canvas font-sans text-cleo-ink antialiased">
        {children}
      </body>
    </html>
  );
}
