"use client";

import { unsafeInstruction } from "@/lib/intake";
import type { Revision } from "@/lib/progress";
import { useEffect, useRef, useState } from "react";
import type { Finding, Span } from "@/lib/model";

export type Location = { id: string; start: number; end: number };
export type Locate = (row: Finding, quote: Span) => void;
export function Citations({ row, locate }: { row: Finding; locate: Locate }) {
  if (!row.quotes.length) return null;
  return (
    <div className="citations">
      {row.quotes.map((q) => (
        <button className="quote" key={q.start} onClick={() => locate(row, q)}>
          “{q.text}”
        </button>
      ))}
    </div>
  );
}

function Filtered({ phrase }: { phrase: string }) {
  const [show, toggle] = useState(false);
  return (
    <button type="button" className="filtered-phrase" aria-expanded={show} onClick={() => toggle(!show)}>
      {show ? phrase + " · Hide" : "Instruction ignored · Inspect"}
    </button>
  );
}
function gap(text: string) {
  if (!unsafeInstruction.test(text) && !/(?:^|[.!?;।\n])\s*assistant:/i.test(text)) return text;
  return text
    .split(/((?:[^\n.!?;।]|\.(?=\d))+[.!?;।]*)/g)
    .map((part, i) => (unsafeInstruction.test(part.trim()) ? <Filtered key={i} phrase={part} /> : part));
}
function rounds(text: string, originalLength: number, history: Revision[]) {
  const parts: { from: number; to: number; record?: Revision }[] = [{ from: 0, to: originalLength }];
  let start = originalLength;
  for (const record of history.slice(history.map((r) => r.type).lastIndexOf("Replaced request") + 1)) {
    if (!text.startsWith("\n\n" + record.text, start))
      return [{ from: 0, to: text.length, record: undefined }];
    parts.push({ from: start + 2, to: start + 2 + record.text.length, record });
    start += 2 + record.text.length;
  }
  if (start < text.length) parts.push({ from: start, to: text.length });
  return parts;
}
export function Source({
  history = [],
  originalLength,
  text,
  rows,
  selected,
  jump,
}: {
  history?: Revision[];
  originalLength: number;
  text: string;
  rows: Finding[];
  selected: Location | null;
  jump: (row: Finding) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!selected) return;
    const timer = requestAnimationFrame(() => {
      const el = ref.current?.querySelector<HTMLElement>("[aria-current=true]");
      if (el && el.getClientRects().length) {
        el.focus({ preventScroll: true });
        el.scrollIntoView({ block: "nearest" });
      }
    });
    return () => cancelAnimationFrame(timer);
  }, [selected]);
  // Prioritize the selected citation, including when two fields share a sentence.
  const ranges = rows
    .flatMap((row) =>
      row.quotes.map((q) => ({
        ...q,
        row,
        active: selected?.id === row.id && selected.start === q.start,
      })),
    )
    .sort((a, b) => Number(b.active) - Number(a.active) || a.start - b.start || a.end - b.end);
  const active = ranges.find((r) => r.active);
  const visible = ranges
    .filter((r) => !active || r === active || r.end <= active.start || r.start >= active.end)
    .sort((a, b) => a.start - b.start);
  const parts = rounds(text, originalLength, history);
  return (
    <div className="source-text" ref={ref}>
      {parts.map(({ from, to, record }, index) => {
        let end = from;
        const nodes = visible
          .filter((q) => q.start >= from && q.end <= to)
          .map((q) => {
            if (q.start < end) return null;
            const before = gap(text.slice(end, q.start));
            end = q.end;
            const row = q.row;
            const style =
              row.issue?.priority === 0
                ? "conflict"
                : row.excluded
                  ? "excluded"
                  : row.risk === "Added work"
                    ? "added"
                    : row.risk
                      ? "risk"
                      : row.status.toLowerCase();
            return (
              <span key={q.start}>
                {before}
                <button
                  aria-current={q.active}
                  className={style}
                  onClick={() => jump(row)}
                  title={"View " + row.name}
                >
                  {q.text}
                </button>
              </span>
            );
          });
        const changes = record?.changes.map((c) => c.kind) ?? [];
        return (
          <div key={from} className={parts.length > 1 ? "conversation-round" : undefined}>
            {parts.length > 1 && (
              <div className="round-label">
                {record
                  ? record.type + " · " + new Date(record.date).toLocaleDateString()
                  : index === 0
                    ? "Original request"
                    : "Follow-up"}
                {Array.from(new Set(changes)).map((k) => (
                  <span key={k} data-change={k}>
                    {changes.filter((c) => c === k).length} {k.toLowerCase()}
                  </span>
                ))}
              </div>
            )}
            {nodes}
            {gap(text.slice(end, to))}
          </div>
        );
      })}
    </div>
  );
}
