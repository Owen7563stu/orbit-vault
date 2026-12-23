import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "OrbitVault — AI-Guarded Milestone Escrow on Stellar Soroban",
  description:
    "Programmable milestone escrow and AI policy treasury copilot built for Stellar Soroban (Stellar Hacks: Full Orbit).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-orbit-bg text-slate-100 antialiased">
        {children}
      </body>
    </html>
  );
}
