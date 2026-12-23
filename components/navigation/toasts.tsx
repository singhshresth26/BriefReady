"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUpRight, CheckCircle2, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useProjectUpdates, type Notice } from "./notifications";

export function notify(text: string) {
  window.dispatchEvent(new CustomEvent("workspace-notice", { detail: text }));
}

type Entry = Notice & { id: number };

function Toast({ entry, dismiss }: { entry: Entry; dismiss: (id: number) => void }) {
  const path = usePathname();
  const [focused, setFocused] = useState(false);
  const { text, project, id, href } = entry;
  useEffect(() => {
    if (focused) return;
    const timer = window.setTimeout(() => dismiss(id), 4500);
    return () => clearTimeout(timer);
  }, [id, dismiss, focused]);
  return (
    <div className="toast" onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}>
      <CheckCircle2 aria-hidden size={19} />
      <div>
        {project && <strong>{project}</strong>}
        {text}
      </div>
      {href && path !== href && (
        <a href={href} aria-label={project ? "View project update" : "View updates"} title="View update">
          <ArrowUpRight size={17} />
        </a>
      )}
      <button aria-label="Dismiss" type="button" onClick={() => dismiss(id)}>
        <X size={16} />
      </button>
    </div>
  );
}

export function Toasts() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const next = useRef(0);
  const dismiss = useCallback((id: number) => {
    setEntries((items) => items.filter((entry) => entry.id !== id));
  }, []);
  const show = useCallback((notice: Notice) => {
    const entry = { ...notice, id: next.current++ };
    setEntries((items) => [...items.slice(-2), entry]);
  }, []);
  useProjectUpdates(show);
  useEffect(() => {
    const receive = (event: Event) => show({ text: (event as CustomEvent<string>).detail });
    window.addEventListener("workspace-notice", receive);
    return () => window.removeEventListener("workspace-notice", receive);
  }, [show]);
  return (
    <div className="toast-host" role="status" aria-atomic="false">
      {entries.map((entry) => (
        <Toast key={entry.id} entry={entry} dismiss={dismiss} />
      ))}
    </div>
  );
}
