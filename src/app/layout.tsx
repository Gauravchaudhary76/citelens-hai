import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CiteLens HAI — Explainable Mini RAG",
  description:
    "AI-Assist, Human-Verified Mini RAG workbench with MMR retrieval, Cohere reranking, interactive citations, and human-in-the-loop source verification.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased dark">
      <body className="min-h-full flex flex-col bg-slate-950 text-slate-100 selection:bg-cyan-500/30 selection:text-cyan-100">
        {children}
      </body>
    </html>
  );
}
