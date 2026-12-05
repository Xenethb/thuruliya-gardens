import type { Metadata } from "next";
import "./globals.css";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://thuruliya-gardens.netlify.app";
const DESCRIPTION = "Premium tropical plants and luxury landscaping in Sri Lanka.";

export const metadata: Metadata = {
    metadataBase: new URL(SITE_URL),
    title: "Thuruliya Gardens",
    description: DESCRIPTION,
    openGraph: {
        title: "Thuruliya Gardens",
        description: DESCRIPTION,
        url: SITE_URL,
        siteName: "Thuruliya Gardens",
        locale: "en_LK",
        type: "website",
        images: [{ url: "/logo.png" }],
    },
    twitter: {
        card: "summary_large_image",
        title: "Thuruliya Gardens",
        description: DESCRIPTION,
        images: ["/logo.png"],
    },
};

export default function RootLayout({
                                       children,
                                   }: {
    children: React.ReactNode;
}) {
    return (
        <html lang="en">
        <body className="antialiased">
        {children}
        </body>
        </html>
    );
}