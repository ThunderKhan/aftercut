import type { ReactNode } from "react";
import { siteMetadata } from "@/server/metadata";
import "@fontsource-variable/inter/wght.css";
import "./globals.css";

export const metadata = siteMetadata;

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
