import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cleo",
  description: "A kid-friendly AI companion for chatting and learning.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-sky-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
