"use client";
import { useEffect, useState } from "react";
import { Search, ArrowUpRight } from "lucide-react";
import { api, describe } from "@/lib/api";
import type { ProjectSummary } from "@/lib/projects";
import Modal from "../modal";
import { Skeleton } from "../loading";

export function Commands() {
  const [open, show] = useState(false),
    [query, search] = useState(""),
    [error, fail] = useState("");
  const [results, set] = useState<ProjectSummary[] | null>(null);
  const [review, enable] = useState(false);
  const [current, select] = useState(0);
  function start() {
    if (document.querySelector("dialog[open]")) return;
    enable(!!document.querySelector(".review-body"));
    search("");
    select(0);
    fail("");
    set(null);
    show(true);
  }
  useEffect(() => {
    const listen = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        start();
      }
    };
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);
  useEffect(() => {
    if (!open) return;
    const cancel = new AbortController();
    const timer = setTimeout(
      () =>
        api
          .projects(query, false, 1, cancel.signal)
          .then((r) => {
            if (cancel.signal.aborted) return;
            set(r.items);
            fail("");
          })
          .catch((e) => {
            if (!cancel.signal.aborted) fail(describe(e));
          }),
      130,
    );
    return () => {
      clearTimeout(timer);
      cancel.abort();
    };
  }, [open, query]);
  const actions = [
    { label: "My projects", href: "/workspace" },
    { label: "New project", href: "/workspace/new" },
    ...(review
      ? ["Breakdown", "Brief", "Checklist", "Reply", "Conflicts", "Copy reply"].map((label) => ({
          label,
          href: "",
        }))
      : []),
  ].filter((a) => a.label.toLowerCase().includes(query.toLowerCase()));
  const items = [
    ...actions,
    ...(results ?? []).map((p) => ({ label: p.title, href: "/workspace/" + p.id })),
  ];
  function run(i: number) {
    const item = items[i];
    if (!item) return;
    show(false);
    if (item.href) location.assign(item.href);
    else window.dispatchEvent(new CustomEvent("review-command", { detail: item.label }));
  }
  return (
    <>
      <button
        type="button"
        className="command-trigger"
        aria-haspopup="dialog"
        aria-keyshortcuts="Control+k Meta+k"
        title="Find a project or action"
        aria-label="Find a project or action"
        onClick={start}
      >
        <Search size={17} />
        <span>Find projects or actions</span>
        <kbd>Ctrl K</kbd>
      </button>
      {open && (
        <Modal wide icon={Search} close={() => show(false)} title="Find a project or action">
          <div className="commands">
            <input
              autoFocus
              aria-label="Find by name"
              placeholder="Search projects or actions…"
              value={query}
              maxLength={100}
              onChange={(e) => {
                search(e.target.value);
                select(0);
                fail("");
                set(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  run(current);
                } else if (["ArrowDown", "ArrowUp"].includes(e.key) && items.length) {
                  e.preventDefault();
                  const next =
                    (current + items.length + (e.key === "ArrowDown" ? 1 : -1)) % items.length;
                  select(next);
                  document.getElementById("command-" + next)?.scrollIntoView({ block: "nearest" });
                }
              }}
            />
            {items.map((item, i) => (
              <button
                type="button"
                data-current={current === i}
                id={"command-" + i}
                key={item.href + item.label}
                onClick={() => run(i)}
              >
                {item.label}
                <ArrowUpRight size={15} />
              </button>
            ))}
            {error && <p role="alert">{error}</p>}
            {!error && results === null && <Skeleton type="search" />}
            {!items.length && results !== null && !error && <p role="status">No matches yet.</p>}
          </div>
        </Modal>
      )}
    </>
  );
}
