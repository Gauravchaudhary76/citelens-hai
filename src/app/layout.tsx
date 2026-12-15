import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CiteLens HAI — Explainable Mini RAG",
  description:
    "AI-Assist, Human-Verified Mini RAG workbench with MMR retrieval, Cohere reranking, interactive citations, and human-in-the-loop source verification. Developed by Gaurav Chaudhary.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased dark" suppressHydrationWarning>
      <body className="min-h-full flex flex-col bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100 selection:bg-emerald-500/25">
        {children}
      </body>
    </html>
  );
}
