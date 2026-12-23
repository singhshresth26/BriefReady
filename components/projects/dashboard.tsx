"use client";

import { useEffect, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  FileText,
  Layers,
  List,
  Pencil,
  Plus,
  ListFilter,
  LoaderCircle,
  Trash2,
} from "lucide-react";
import { api, describe } from "@/lib/api";
import type { ProjectList, ProjectSummary } from "@/lib/projects";
import { Deck } from "../landing";
import { Pending, Skeleton } from "../loading";
import { Breadcrumbs } from "../navigation/breadcrumbs";
import { activityChanged } from "../navigation/notifications";
import { notify } from "../navigation/toasts";
import { projectStatus, filters, type ProjectFilter } from "@/lib/projects";
import Modal from "../modal";

type Action = { kind: "rename" | "delete"; project: ProjectSummary };
const date = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" });

function Overview({ metrics: m }: { metrics: NonNullable<ProjectList["metrics"]> }) {
  const totals = Object.entries(m.amounts).map(([currency, n]) =>
    new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      currencyDisplay: "code",
      minimumFractionDigits: 0,
    }).format(n),
  );
  return (
    <dl className="pipeline" aria-label="Matching projects">
      <div>
        <dt>Proposal value</dt>
        <dd>{totals.join(" · ") || "—"}</dd>
      </div>
      <div>
        <dt>Ready to scope</dt>
        <dd>{m.ready}</dd>
      </div>
      <div>
        <dt>With conflicts</dt>
        <dd>{m.conflicts}</dd>
      </div>
      <div>
        <dt>Extra requests</dt>
        <dd>{m.additions}</dd>
      </div>
      <div>
        <dt>Average readiness</dt>
        <dd>{m.readiness === null ? "—" : m.readiness + "%"}</dd>
      </div>
    </dl>
  );
}
function Reminder({ item }: { item: ProjectSummary }) {
  if (!item.shareUntil || Date.parse(item.shareUntil) <= Date.now()) return null;
  const days = item.sharedAt ? Math.floor((Date.now() - Date.parse(item.sharedAt)) / 86400000) : 0;
  const text =
    "Hi! Just following up on the questions I sent about " +
    item.title +
    ". Could you take a look when you have a moment? Your answers will help me confirm the scope and timing. Thank you!";
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      notify("Follow-up copied.");
    } catch {
      window.prompt("Copy this follow-up", text);
    }
  }
  return (
    <button type="button" className="reminder" onClick={copy} title="Copy a follow-up message">
      Waiting on client{days > 0 ? " · " + days + (days === 1 ? " day" : " days") : ""}{" "}
      <span>Copy follow-up</span>
    </button>
  );
}
export default function Dashboard() {
  const [status, setStatus] = useState<ProjectFilter>("All");
  const [results, setResults] = useState<ProjectList | null>(null);
  const [archive, setArchive] = useState(false);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [deck, setDeck] = useState(false);
  const [action, setAction] = useState<Action | null>(null);
  const [error, setError] = useState("");
  const [updating, setUpdating] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const cancel = new AbortController();
    setResults(null);
    setError("");
    let generation = 0;
    const load = () => {
      const current = ++generation;
      api
        .projects(query, archive, page, cancel.signal, status)
        .then((data) => {
          if (!cancel.signal.aborted && current === generation) setResults(data);
        })
        .catch((err) => {
          if (!cancel.signal.aborted && current === generation) setError(describe(err));
        });
    };
    const timer = setTimeout(load, query ? 200 : 0);
    window.addEventListener("client-activity", load);
    return () => {
      window.removeEventListener("client-activity", load);
      clearTimeout(timer);
      cancel.abort();
    };
  }, [archive, query, page, revision, status]);
  const filtered = !!query || status !== "All";
  async function update(id: string, operation: () => Promise<unknown>) {
    if (updating) return;
    setError("");
    setUpdating(id);
    try {
      await operation();
      activityChanged();
      notify(
        action?.kind === "delete"
          ? "Project deleted"
          : action?.kind === "rename"
            ? "Project details updated"
            : archive
              ? "Project restored"
              : "Project archived",
      );
      setAction(null);
      setRevision((r) => r + 1);
    } catch (err) {
      setError(describe(err));
    } finally {
      setUpdating(null);
    }
  }
  function close() {
    if (updating) return;
    setAction(null);
    setError("");
  }
  return (
    <div className="dashboard">
      <Breadcrumbs />
      <header className="dashboard-head">
        <div>
          <h1>
            My projects<span className="amber">.</span>
          </h1>
        </div>
        <a href="/workspace/new" className="pill primary">
          <Plus size={18} />
          New project
        </a>
      </header>
      <div className="dashboard-tools">
        <div className="project-filters">
          {["Active", "Archived"].map((item, i) => (
            <button
              key={item}
              aria-pressed={archive === !!i}
              onClick={() => {
                setArchive(!!i);
                setStatus("All");
                setPage(1);
              }}
            >
              {item}
              {results && archive === !!i && <span>{results.total}</span>}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <label className="project-search">
            <ListFilter size={16} />
            <input
              type="search"
              aria-label="Search projects"
              maxLength={100}
              value={query}
              placeholder="Filter by name or client"
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
            />
          </label>
          <div className="view-toggle">
            <button
              className="icon"
              aria-pressed={!deck}
              title="List view"
              aria-label="List view"
              onClick={() => setDeck(false)}
            >
              <List />
            </button>
            <button
              className="icon"
              aria-pressed={deck}
              title="Card view"
              aria-label="Deck view"
              onClick={() => setDeck(true)}
            >
              <Layers />
            </button>
          </div>
        </div>
      </div>
      <div className="status-choices" role="group" aria-label="Project status">
        {filters.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={f === status}
            onClick={() => {
              setStatus(f);
              setPage(1);
            }}
          >
            {f}
          </button>
        ))}
      </div>
      {results?.metrics && results.metrics.count > 0 && <Overview metrics={results.metrics} />}
      {updating && !action && (
        <div className="sr-only">
          <Pending label={archive ? "Restoring project" : "Archiving project"} />
        </div>
      )}
      {error && !action && (
        <div className="notice flex gap-4 items-center" role="alert">
          {error}
          <button className="text-btn" onClick={() => setRevision((r) => r + 1)}>
            Reload
          </button>
        </div>
      )}
      {!results && !error && <Skeleton type="list" />}
      {results &&
        (!results.items.length ? (
          <div className="empty-projects">
            <div className="empty-art" aria-hidden="true">
              <i />
              <i />
              <div>
                <FileText size={26} strokeWidth={1.4} />
              </div>
            </div>
            <h2>
              {filtered ? "No matches" : archive ? "Archive is empty" : "Start your first project"}
            </h2>
            <p>
              {filtered
                ? "Try another name or project status."
                : archive
                  ? "Projects you archive will appear here."
                  : "Paste a message from a client to create your first brief, checklist and reply."}
            </p>
            {filtered ? (
              <button
                className="pill small"
                onClick={() => {
                  setQuery("");
                  setStatus("All");
                  setPage(1);
                }}
              >
                {status === "All" ? "Clear search" : "Clear filters"}
              </button>
            ) : (
              !archive && (
                <a className="pill small" href="/workspace/new">
                  Create a project <ArrowUpRight size={16} />
                </a>
              )
            )}
          </div>
        ) : deck ? (
          <div className="project-deck">
            <Deck key={results.items.map((i) => i.id).join(",")} projects={results.items} />
          </div>
        ) : (
          <div className="project-list">
            <div className="project-line eyebrow">
              <span>Project / Client</span>
              <span>Status</span>
              <span>Tasks</span>
              <span>Updated</span>
              <span>Manage</span>
            </div>
            {results.items.map((item) => (
              <div className="project-line" key={item.id}>
                <div className="min-w-0">
                  <a href={"/workspace/" + item.id} className="project-name">
                    <h2>
                      <span title={item.title}>{item.title}</span>
                      <ArrowUpRight size={16} />
                    </h2>
                    {item.client && <span title={item.client}>{item.client}</span>}
                  </a>
                  <Reminder item={item} />
                </div>
                <div className="project-state">
                  {projectStatus(item.state)}
                  {item.open > 0 && (
                    <span>
                      {item.open} {item.open === 1 ? "question" : "questions"} to ask
                    </span>
                  )}
                </div>
                <div className="project-tasks">{item.tasks ? item.done + " / " + item.tasks : "—"}</div>
                <time dateTime={item.updatedAt}>{date.format(new Date(item.updatedAt))}</time>
                <div className="tools">
                  <button
                    className="icon"
                    disabled={!!updating}
                    title="Edit details"
                    aria-label={"Edit details for " + item.title}
                    onClick={() => setAction({ kind: "rename", project: item })}
                  >
                    <Pencil />
                  </button>
                  <button
                    className="icon"
                    aria-busy={updating === item.id && !action}
                    disabled={!!updating}
                    title={archive ? "Restore" : "Archive"}
                    aria-label={(archive ? "Restore " : "Archive ") + item.title}
                    onClick={() =>
                      update(item.id, () => api.update(item.id, item.version, { archived: !archive }))
                    }
                  >
                    {updating === item.id && !action ? (
                      <LoaderCircle aria-hidden="true" className="animate-spin" />
                    ) : archive ? (
                      <ArchiveRestore />
                    ) : (
                      <Archive />
                    )}
                  </button>
                  <button
                    className="icon"
                    disabled={!!updating}
                    title="Delete project"
                    aria-label={"Delete " + item.title}
                    onClick={() => setAction({ kind: "delete", project: item })}
                  >
                    <Trash2 />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ))}
      {results && results.pages > 1 && (
        <nav className="pagination" aria-label="Project pages">
          <button
            className="icon"
            aria-label="Previous page"
            disabled={results.page === 1}
            onClick={() => setPage(results.page - 1)}
          >
            <ArrowLeft />
          </button>
          Page {results.page} of {results.pages}
          <button
            className="icon"
            aria-label="Next page"
            disabled={results.page === results.pages}
            onClick={() => setPage(results.page + 1)}
          >
            <ArrowRight />
          </button>
        </nav>
      )}
      {action && (
        <Modal
          icon={action.kind === "delete" ? Trash2 : Pencil}
          destructive={action.kind === "delete"}
          busy={!!updating}
          title={action.kind === "delete" ? "Delete project?" : "Edit project details"}
          close={close}
        >
          <form
            className="form-stack"
            onSubmit={(e) => {
              e.preventDefault();
              const { id, version } = action.project;
              const form = new FormData(e.currentTarget);
              void update(id, () =>
                action.kind === "delete"
                  ? api.remove(id, version)
                  : api.update(id, version, {
                      title: String(form.get("title")),
                      client: String(form.get("client")),
                    }),
              );
            }}
          >
            {action.kind === "delete" ? (
              <p>
                This permanently deletes “{action.project.title}”, including its original message and all
                edits.
              </p>
            ) : (
              <>
                <label>
                  Project name
                  <input required maxLength={100} name="title" defaultValue={action.project.title} />
                </label>
                <label>
                  Client
                  <input maxLength={100} name="client" defaultValue={action.project.client} />
                </label>
              </>
            )}
            {error && (
              <p className="amber" role="alert">
                {error}
              </p>
            )}
            <div className="actions justify-end">
              <button type="button" disabled={!!updating} className="text-btn" onClick={close}>
                Cancel
              </button>
              <button className="pill small primary" aria-busy={!!updating} disabled={!!updating}>
                {updating ? (
                  <Pending label={action.kind === "delete" ? "Deleting project" : "Saving changes"} />
                ) : action.kind === "delete" ? (
                  "Delete project"
                ) : (
                  "Save changes"
                )}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
