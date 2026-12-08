import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Dr. Joe — Real Estate Business Operating System",
  description:
    "Dr. Joe enterprise AI-powered real estate portfolio, Section 8, tenant, staff, maintenance, and financial operating system.",
  icons: {
    icon: "/dr-joe-icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
