import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "LeadFit",
  description: "Qualify leads with AI and create matching HubSpot CRM records."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
