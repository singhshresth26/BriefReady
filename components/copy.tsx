"use client";

import { useRef, useEffect, useState } from "react";
import { Check, Copy, ChevronDown } from "lucide-react";
import type { Format } from "@/lib/draft";
import Modal from "./modal";

export function CopyBar({
  name,
  text,
  format,
  change,
}: {
  name: string;
  text: string;
  format: Format;
  change: (f: Format) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    setCopied(false);
    return () => clearTimeout(timer.current);
  }, [text]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2200);
    } catch {
      setManual(text);
    }
  }
  return (
    <div className="copy-bar">
      <label>
        <select
          aria-label="Copy format"
          value={format}
          onChange={(e) => change(e.target.value as Format)}
        >
          <option>Plain text</option>
          <option>Markdown</option>
        </select>
        <ChevronDown size={14} />
      </label>
      <button disabled={!text} className="pill primary small" onClick={copy}>
        {copied ? <Check size={15} /> : <Copy size={14} />}
        <span aria-live="polite">{copied ? "Copied" : "Copy " + name}</span>
      </button>
      {manual && (
        <Modal icon={Copy} title="Copy manually" close={() => setManual("")}>
          <p>Clipboard access is unavailable. Select the text and copy it with your device controls.</p>
          <textarea
            aria-label="Text to copy"
            readOnly
            value={manual}
            className="mt-4"
            rows={9}
            onFocus={(e) => e.target.select()}
          />
          <button
            className="pill small mt-4"
            onClick={(e) => e.currentTarget.parentElement?.querySelector("textarea")?.select()}
          >
            Select all
          </button>
        </Modal>
      )}
    </div>
  );
}
