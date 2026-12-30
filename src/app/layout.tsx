import type { Metadata } from "next";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/700.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/600.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Gokulraj G — Python, Full-Stack & Gen AI Portfolio",
  description:
    "Interactive editorial portfolio for Gokulraj G showcasing Python, Full-Stack development (React.js, Node.js, FastAPI), Generative AI, Agentic AI (LangGraph, Gemini), Deep Learning, and SQL systems.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-dvh antialiased selection:bg-[#ede26a]/30 selection:text-[#191715]">
        {children}
      </body>
    </html>
  );
}
