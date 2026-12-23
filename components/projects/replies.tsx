"use client";
import { useState, type ReactNode } from "react";
import { History, MessagesSquare, FileSignature } from "lucide-react";
import { api, describe } from "@/lib/api";
import { cleanThread } from "@/lib/intake";
import type { Project } from "@/lib/projects";
import Modal from "../modal";
import { Pending } from "../loading";
import { IntakeTools } from "../intake-tools";

type ToolProps = { project: Project; disabled: boolean };
export function PasteReply({
  project,
  disabled,
  update,
}: ToolProps & { update: (project: Project) => void }) {
  const [visible, open] = useState(false);
  const [text, write] = useState("");
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  async function apply() {
    if (busy) return;
    wait(true);
    fail("");
    try {
      const result = await api.followup(project.id, project.version, cleanThread(text).text);
      update(result);
      open(false);
    } catch (e) {
      fail(describe(e));
    } finally {
      wait(false);
    }
  }

  return (
    <>
      <button disabled={disabled} type="button" className="paste-reply" onClick={() => open(true)}>
        <MessagesSquare size={16} />
        Paste client reply
      </button>
      {visible && (
        <Modal icon={MessagesSquare} busy={busy} title="Paste client reply" close={() => open(false)}>
          <p>
            Add the next message to your review. New work stays separate until confirmed. This closes any
            open client link.
          </p>
          <textarea
            id="followup"
            aria-label="Client reply"
            readOnly={busy}
            rows={7}
            maxLength={10000}
            className="mt-4"
            value={text}
            onChange={(e) => write(e.target.value)}
            placeholder="Paste the latest message…"
          />
          <IntakeTools target="followup" text={text} set={write} />
          {error && <p role="alert">{error}</p>}
          <button
            className="pill primary small mt-5"
            aria-busy={busy}
            disabled={busy || !text.trim() || disabled}
            onClick={apply}
          >
            {busy ? <Pending label="Checking changes" /> : "Add to review"}
          </button>
        </Modal>
      )}
    </>
  );
}

export function ProjectActions({
  project,
  disabled,
  proposal,
  children,
}: ToolProps & { proposal: () => void; children: ReactNode }) {
  const [visible, open] = useState(false);
  const entries = project.history?.slice().reverse() || [];
  const latest = entries[0];
  const conflicts = latest?.changes.filter((c) => c.kind === "Conflict").length;

  const updates = latest
    ? [
        { label: "resolved", count: latest.changes.filter((c) => c.kind === "Resolved").length },
        { label: "added", count: latest.changes.filter((c) => c.kind === "Added work").length },
        { label: conflicts === 1 ? "conflict" : "conflicts", count: conflicts },
        { label: "still open", count: latest.changes.filter((c) => c.kind === "Still open").length },
      ]
        .filter((change) => change.count)
        .map((c) => c.count + " " + c.label)
    : [];
  return (
    <>
      <div className="project-actions">
        {children}
        <button type="button" className="text-btn" onClick={() => open(true)}>
          <History size={16} />
          History
        </button>
        <button type="button" className="pill small" disabled={disabled} onClick={proposal}>
          <FileSignature size={15} />
          Proposal
        </button>
      </div>
      {latest && (
        <button className="latest" onClick={() => open(true)}>
          {latest.type}
          {updates.length ? " · " + updates.join(" · ") : ""} <span>View changes ↗</span>
        </button>
      )}
      {visible && (
        <Modal wide icon={History} title="Revision history" close={() => open(false)}>
          {entries.length === 0 && (
            <p>When a client answers or you add a reply, you’ll see what changed here.</p>
          )}
          {entries.map((entry) => (
            <section className="revision" key={entry.id}>
              <small>{new Date(entry.date).toLocaleString()}</small>
              <h3>{entry.type}</h3>
              <p>
                Readiness {entry.before}% → {entry.after}%
              </p>
              {entry.changes.map((c, i) => (
                <div key={i}>
                  <b data-kind={c.kind}>{c.kind}</b> {c.label}
                  <p>
                    {c.before && c.before + " → "}
                    {c.after}
                  </p>
                </div>
              ))}
              {entry.type === "Pasted reply" && !entry.changes.length && (
                <p>No clear changes found. Read the reply and update the brief if needed.</p>
              )}
              <details>
                <summary>View message</summary>
                <p className="whitespace-pre-wrap">{entry.text}</p>
              </details>
              {entry.previous && (
                <details>
                  <summary>Previous request</summary>
                  <p className="whitespace-pre-wrap">{entry.previous}</p>
                </details>
              )}
            </section>
          ))}
        </Modal>
      )}
    </>
  );
}
