
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DebForge AI",
  description: "AI-powered jailbreak tweak development studio."
};

export default function RootLayout({
  children
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
