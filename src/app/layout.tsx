import type { Metadata } from "next";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Bluebonnet Control Room",
  description: "A governed AI workflow demo for a fictional CPA firm.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <header className="border-b border-zinc-200">
          <nav className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-6 px-6 py-4 text-sm">
            <span className="font-semibold">Bluebonnet Control Room</span>
            <Link href="/" className="hover:underline">Map</Link>
            <Link href="/run" className="hover:underline">Run</Link>
            <span className="ml-auto text-zinc-600">Fictional firm, fictional data</span>
          </nav>
        </header>
        {children}
      </body>
    </html>
  );
}
