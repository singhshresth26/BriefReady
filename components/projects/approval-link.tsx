"use client";
import { useState } from "react";
import { Link2, CheckCircle2 } from "lucide-react";
import { api, describe } from "@/lib/api";
import type { Project } from "@/lib/projects";
import type { Receipt } from "@/lib/proposal";
import { Pending } from "../loading";
import { notify } from "../navigation/toasts";

export function ApprovalLink({
  project,
  dirty,
  disabled,
  approved,
  view,
  refresh,
}: {
  project: Project;
  dirty: boolean;
  disabled: boolean;
  approved: boolean;
  view: (r: Receipt) => void;
  refresh: (p: Project) => void;
}) {
  const [url, setUrl] = useState("");
  const [pending, wait] = useState<"new" | "close" | null>(null);
  const [error, fail] = useState("");
  const active = project.approvalUntil && Date.parse(project.approvalUntil) > Date.now();
  async function manage(close: boolean) {
    if (pending) return;
    wait(close ? "close" : "new");
    fail("");
    try {
      if (close) {
        await api.closeProposal(project.id);
        setUrl("");
        refresh({ ...project, approvalUntil: undefined });
        notify("Approval link closed.");
      } else {
        const link = await api.shareProposal(project.id, project.version);
        const href = location.origin + "/proposal/" + link.token;
        setUrl(href);
        refresh({ ...project, approvalUntil: link.expires });
        try {
          await navigator.clipboard.writeText(href);
          notify("Approval link copied.");
        } catch {
          notify("Select the approval link to copy it.");
        }
      }
    } catch (e) {
      fail(describe(e));
    } finally {
      wait(null);
    }
  }
  return (
    <div className="approval-tools">
      <h3>Client approval</h3>
      {approved ? (
        <p>This version is approved. Changing the draft keeps the original receipt.</p>
      ) : (
        <p>
          Anyone with this link can approve the paper preview by typing a name. Share it privately. The
          link expires after seven days or when the offer expires, whichever comes first.
        </p>
      )}
      {dirty || !project.proposal ? <p>Save your changes before sharing.</p> : null}
      {!approved && (
        <div className="actions">
          <button
            type="button"
            className="pill small"
            disabled={disabled || !!pending || dirty || !project.proposal || project.archived}
            onClick={() => manage(false)}
          >
            {pending === "new" ? (
              <Pending label="Creating link" />
            ) : (
              <>
                <Link2 size={15} />
                {active ? "Replace approval link" : "Create approval link"}
              </>
            )}
          </button>
          {active && (
            <button
              type="button"
              className="text-btn"
              disabled={disabled || !!pending}
              onClick={() => manage(true)}
            >
              {pending === "close" ? "Closing…" : "Close link"}
            </button>
          )}
        </div>
      )}
      {active && (
        <p>
          Open until {new Date(project.approvalUntil!).toLocaleString()}. Changes to the paper preview
          close this link when saved.
        </p>
      )}
      {active && url && (
        <div className="link-field">
          <input
            aria-label="Proposal approval link"
            value={url}
            readOnly
            onFocus={(e) => e.target.select()}
          />
          <a href={url} target="_blank" rel="noreferrer">
            Open ↗
          </a>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {project.approvals
        ?.slice()
        .reverse()
        .map((r) => (
          <button key={r.fingerprint} type="button" className="receipt-link" onClick={() => view(r)}>
            <CheckCircle2 size={16} />
            Scope locked · {r.signer} · {new Date(r.signedAt).toLocaleDateString()} ↗
          </button>
        ))}
    </div>
  );
}
