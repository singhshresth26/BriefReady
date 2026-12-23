"use client";
import { useState } from "react";
import { notify } from "../navigation/toasts";
import { Pending } from "../loading";
import { Link2, ArrowUpRight } from "lucide-react";
import { api, describe } from "@/lib/api";
import type { Project } from "@/lib/projects";
export function ClientLink({
  project,
  disabled,
  selected,
  link,
  change,
}: {
  project: Project;
  disabled: boolean;
  selected: number;
  link: { url: string; until?: string };
  change: (value: { url: string; until?: string }) => void;
}) {
  const { url, until } = link;
  const [status, show] = useState("");
  const [pending, wait] = useState<"create" | "close" | null>(null);
  const busy = pending !== null;
  const active = until && Date.parse(until) > Date.now();
  async function send(revoke = false) {
    if (busy) return;
    wait(revoke ? "close" : "create");
    show("");
    try {
      if (revoke) {
        await api.closeShare(project.id);
        change({ url: "" });
        notify("Client link closed.");
        return;
      }
      const result = await api.share(project.id, project.version);
      const link = location.origin + "/share/" + result.token;
      change({ url: link, until: result.expires });
      try {
        await navigator.clipboard.writeText(link);
        notify("Client link copied.");
      } catch {
        show("Select the link below to copy it.");
      }
    } catch (e) {
      show(describe(e));
    } finally {
      wait(null);
    }
  }
  return (
    <div className="client-link">
      <h3>Share questions by link</h3>
      <p>
        Only the selected questions are visible. Anyone with the link can answer once. The link expires
        in seven days. Changes to the questions require a new link.
      </p>
      <div className="actions">
        <button
          type="button"
          className="pill small primary"
          aria-busy={pending === "create"}
          disabled={busy || disabled || !selected || project.archived}
          onClick={() => send()}
        >
          {pending === "create" ? (
            <Pending label={active ? "Replacing link" : "Creating link"} />
          ) : (
            <>
              <Link2 size={15} />
              {active ? "Replace link" : "Create client link"}
            </>
          )}
        </button>
        {active && (
          <button
            className="text-btn"
            aria-busy={pending === "close"}
            disabled={busy}
            onClick={() => send(true)}
          >
            {pending === "close" ? <Pending label="Closing link" /> : "Close link"}
          </button>
        )}
      </div>
      {active && (
        <p>
          Open until {new Date(until).toLocaleDateString()}. Changing the shared questions or replacing
          the link closes it.
        </p>
      )}
      {status && <p role="status">{status}</p>}
      {url && active && (
        <div className="link-field">
          <input
            readOnly
            aria-label="Client answer link"
            onFocus={(e) => e.target.select()}
            value={url}
          />
          <a href={url} rel="noreferrer" target="_blank">
            Open <ArrowUpRight size={15} />
          </a>
        </div>
      )}
    </div>
  );
}
