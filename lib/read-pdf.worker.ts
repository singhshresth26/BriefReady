import { getDocumentProxy, extractTextItems } from "unpdf";

// Keep document parsing off the UI thread and never request the original file from a server.
self.onmessage = async (event: MessageEvent<ArrayBuffer>) => {
  try {
    const pdf = await getDocumentProxy(new Uint8Array(event.data), { useWasm: false });
    try {
      if (pdf.numPages > 40) {
        self.postMessage({ error: "Choose a PDF with up to 40 pages." });
        return;
      }
      const { items } = await extractTextItems(pdf);
      const pages = items.map((lines) =>
        lines
          .map(({ str, hasEOL }) => str + (hasEOL ? "\n" : " "))
          .join("")
          .replace(/[ \t]+/g, " ")
          .trim(),
      );
      const text = pages.join("\n\n").trim();
      if (!text) {
        self.postMessage({ error: "No selectable text found. Paste the text from the scanned pages." });
        return;
      }
      self.postMessage({ text, skipped: pages.some((p) => !p) });
    } finally {
      await pdf.loadingTask.destroy();
    }
  } catch {
    self.postMessage({ error: "Couldn’t read this PDF. Try an unlocked document or paste its text." });
  }
};
