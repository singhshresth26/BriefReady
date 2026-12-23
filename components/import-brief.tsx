"use client";
import { useEffect, useRef, useState } from "react";
import { FileInput } from "lucide-react";
import Modal from "./modal";
import { Pending } from "./loading";
import { limit } from "@/lib/model";

type Result = { text?: string; skipped?: boolean; error?: string };
function pdfText(data: ArrayBuffer, signal: AbortSignal) {
  return new Promise<Result>((resolve) => {
    const worker = new Worker(new URL("../lib/read-pdf.worker.ts", import.meta.url), { type: "module" });
    function end(result: Result) {
      clearTimeout(timer);
      signal.removeEventListener("abort", cancel);
      worker.terminate();
      resolve(result);
    }
    const cancel = () => end({});
    const timer = setTimeout(() => end({ error: "Reading took too long. Try a shorter file." }), 20000);
    signal.addEventListener("abort", cancel, { once: true });
    // PDF.js also posts a worker readiness message before extraction finishes.
    worker.onmessage = ({ data }: MessageEvent<Result>) => {
      if (typeof data.text === "string" || typeof data.error === "string") end(data);
    };
    worker.onerror = () => end({ error: "Couldn’t open this document. Paste the text instead." });
    worker.postMessage(data, [data]);
  });
}

export function ImportBrief({
  text,
  append,
  target,
}: {
  text: string;
  append: (next: string) => void;
  target: string;
}) {
  const file = useRef<HTMLInputElement>(null);
  const task = useRef<AbortController | null>(null);
  const [pending, wait] = useState(false);
  const [draft, write] = useState("");
  const [note, show] = useState("");
  const [error, fail] = useState("");
  const [open, setOpen] = useState(false);
  async function read(input: File) {
    task.current?.abort();
    const controller = (task.current = new AbortController());
    fail("");
    show("");
    write("");
    wait(true);
    try {
      if (input.size > 8 * 1024 * 1024) {
        fail("Choose a PDF or text file under 8 MB.");
        return;
      }
      if (!/\.(pdf|txt|md)$/i.test(input.name)) {
        fail("Choose a text-based PDF, TXT or Markdown file.");
        return;
      }
      const data = await input.arrayBuffer();
      if (controller.signal.aborted) return;
      const result: Result = /\.pdf$/i.test(input.name)
        ? await pdfText(data, controller.signal)
        : { text: new TextDecoder("utf-8", { fatal: true }).decode(data) };
      if (controller.signal.aborted) return;
      if (result.error || !result.text?.trim()) {
        fail(result.error || "No readable text found.");
        return;
      }
      if (result.text.length > 200000) {
        fail("Choose a shorter document or paste only the relevant section.");
        return;
      }
      if (result.skipped) show("Some pages had no selectable text. Check for missing details.");
      write(result.text.trim());
      setOpen(true);
    } catch {
      if (!controller.signal.aborted)
        fail("Couldn’t read the file. Try an unlocked PDF or paste the text instead.");
    } finally {
      if (!controller.signal.aborted) wait(false);
    }
  }
  useEffect(() => {
    const field = document.getElementById(target);
    function over(event: DragEvent) {
      if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
    }
    function drop(event: DragEvent) {
      const input = event.dataTransfer?.files[0];
      if (!input) return;
      event.preventDefault();
      if (!(field as HTMLTextAreaElement).readOnly) void read(input);
    }
    field?.addEventListener("dragover", over);
    field?.addEventListener("drop", drop);
    return () => {
      task.current?.abort();
      field?.removeEventListener("dragover", over);
      field?.removeEventListener("drop", drop);
    };
  }, [target]);
  const next = [text, draft.trim()].filter(Boolean).join("\n\n");
  function close() {
    setOpen(false);
    write("");
  }
  return (
    <>
      <input
        type="file"
        hidden
        ref={file}
        accept=".pdf,.txt,.md"
        aria-label="Import client document"
        onChange={(e) => {
          const input = e.target.files?.[0];
          e.target.value = "";
          if (input) void read(input);
        }}
      />
      <button
        type="button"
        title="Drop a file into the message or choose one here"
        disabled={pending}
        onClick={() => file.current?.click()}
      >
        {pending ? (
          <Pending label="Reading file" />
        ) : (
          <>
            <FileInput size={14} />
            Import PDF or text
          </>
        )}
      </button>
      {error && <span role="alert">{error}</span>}
      {open && (
        <Modal title="Review imported text" icon={FileInput} close={close}>
          <p>Only the text you add goes into the message. The file stays on this device. {note}</p>
          <textarea
            rows={8}
            aria-label="Imported text"
            value={draft}
            onChange={(e) => write(e.target.value)}
          />
          <p className={next.length > limit ? "amber" : "hint"}>
            {next.length > limit ? "Shorten this text to fit your message. " : ""}
            {next.length.toLocaleString("en-US")} / 10,000 characters
          </p>
          <div className="actions justify-end mt-5">
            <button type="button" className="text-btn" onClick={close}>
              Cancel
            </button>
            <button
              type="button"
              className="pill small primary"
              disabled={!draft.trim() || next.length > limit}
              onClick={() => {
                append(next);
                close();
              }}
            >
              Add to message
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
