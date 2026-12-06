import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mein Tag – Dein persönliches Dashboard",
  description: "Plane deinen Tag, pflege kleine Gewohnheiten und halte Gedanken fest.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="de" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
