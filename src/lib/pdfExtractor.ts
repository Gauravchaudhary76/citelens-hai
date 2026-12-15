"use client";

export async function extractTextFromFile(file: File): Promise<string> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".txt") || name.endsWith(".md")) {
    return file.text();
  }

  if (name.endsWith(".pdf")) {
    const pdfjs = await import("pdfjs-dist");
    const localWorkerUrl = "/pdf.worker.min.mjs";
    const cdnWorkerUrl = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

    try {
      const probe = await fetch(localWorkerUrl, { method: "HEAD" });
      pdfjs.GlobalWorkerOptions.workerSrc = probe.ok
        ? localWorkerUrl
        : cdnWorkerUrl;
    } catch {
      pdfjs.GlobalWorkerOptions.workerSrc = cdnWorkerUrl;
    }

    const buffer = await file.arrayBuffer();
    const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
    const pdf = await loadingTask.promise;

    const pages: string[] = [];
    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const content = await page.getTextContent();
      const pageLines: string[] = [];
      let currentLine = "";

      for (const item of content.items) {
        if ("str" in item) {
          currentLine += item.str;
          if ("hasEOL" in item && item.hasEOL) {
            pageLines.push(currentLine.trimEnd());
            currentLine = "";
          } else {
            currentLine += " ";
          }
        }
      }
      if (currentLine.trim()) {
        pageLines.push(currentLine.trim());
      }
      pages.push(pageLines.join("\n"));
    }

    const extracted = pages.join("\n\n").trim();
    if (!extracted) {
      throw new Error(
        "No selectable text could be extracted from this PDF. Please upload a text-based PDF or paste the text directly."
      );
    }
    return extracted;
  }

  throw new Error(
    "Unsupported file type. Please upload a .txt, .md, or .pdf file."
  );
}
