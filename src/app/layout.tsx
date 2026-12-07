import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Smart Service Quotation Builder — Digital Service Showroom",
  description:
    "Explore website development phases, compare Basic, Standard, and Advanced configurations, see transparent INR pricing, and request a tailored quotation.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#F8F8F6] text-[#171717] selection:bg-indigo-900 selection:text-white">
        {children}
      </body>
    </html>
  );
}
