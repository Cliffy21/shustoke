import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Shusto — Considered footwear for everyday life",
  description: "Thoughtful sneakers for wherever the day decides to go. Designed with intention and made to move with you.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
