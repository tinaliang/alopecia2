import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Alopecia Diagnostic Tool",
  description: "Dermatopathology decision support tool for alopecia diagnosis",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
