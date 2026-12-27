import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Little Lunchbox",
  description: "A cozy weekly menu and grocery list maker.",
  icons: {
    icon: "/art/paint/icon.png",
    shortcut: "/art/paint/icon.png",
    apple: "/app-icon/painted-cat-180.png",
  },
  appleWebApp: { capable: true, title: "Lunchbox" },
};

export const viewport: Viewport = {
  // vinext leaves out viewportFit, so it travels with the width. It lets the painted cloth run up to the screen edges.
  width: "device-width, viewport-fit=cover",
  initialScale: 1,
  themeColor: "#cfe0f5",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        {/* Sent with the login, or Cloudflare would answer with its login page instead of this file. */}
        <link rel="manifest" href="/app.webmanifest" crossOrigin="use-credentials" />
      </head>
      <body>{children}</body>
    </html>
  );
}
