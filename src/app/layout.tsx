import type { Metadata } from "next";
import { Nunito, Plus_Jakarta_Sans } from "next/font/google";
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

export const metadata: Metadata = {
  title: "Cleo — Friendly AI Companion for Kids",
  description:
    "A welcoming, playful, and kid-safe AI companion for chatting, stories, and curiosity.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${nunito.variable} ${plusJakartaSans.variable}`}
    >
      <body className="min-h-screen bg-[#fcfdff] font-sans text-[#0f172a] antialiased">
        {children}
      </body>
    </html>
  );
}
