"use client";
import { useState, useEffect } from "react";
import { ArrowUpRight, CheckCircle2, Link2, Send } from "lucide-react";
import { api, describe } from "@/lib/api";
import { value, type Entry } from "@/lib/draft";
import type { Project } from "@/lib/projects";
import {
  services,
  serviceName,
  repository,
  draftUrl,
  type Destination,
  type AccountLink,
  type Service,
  type ExportRecord,
} from "@/lib/task-exports";
import Modal from "../modal";
import { Pending } from "../loading";

type Props = {
  project: Project;
  tasks: Entry[];
  disabled: boolean;
  destination: Service | null;
  choose: (s: Service | null) => void;
};

export function TaskExport({ project, tasks, disabled, destination, choose }: Props) {
  const open = tasks.filter((row) => !row.checked);
  if (!open.length && !destination) return null;
  return (
    <>
      {services.map((service) => (
        <button
          key={service}
          type="button"
          className="pill small mt-5"
          disabled={disabled}
          onClick={() => choose(service)}
        >
          {service === "github" ? "GitHub Issues" : "Trello"}
          <ArrowUpRight size={14} />
        </button>
      ))}
      {destination && (
        <ExportDialog
          key={destination}
          service={destination}
          project={project}
          rows={open}
          close={() => choose(null)}
          disabled={disabled}
        />
      )}
    </>
  );
}

function ExportDialog({
  service,
  project,
  rows,
  close,
  disabled,
}: {
  service: Service;
  project: Project;
  rows: Entry[];
  close: () => void;
  disabled: boolean;
}) {
  const github = service === "github";
  const name = serviceName[service];
  const [account, setAccount] = useState<AccountLink>();
  const [boards, setBoards] = useState<Destination[]>([]);
  const [lists, setLists] = useState<Destination[]>([]);
  const [board, setBoard] = useState("");
  const [list, setList] = useState("");
  const [path, setPath] = useState("");
  const [selected, select] = useState<string[]>([]);
  const [history, record] = useState<ExportRecord[]>([]);
  const [status, setStatus] = useState("");
  const [busy, wait] = useState("");
  const [error, fail] = useState("");
  const [refresh, reload] = useState(0);
  const [drafts, showDrafts] = useState(false);
  const direct = !!account?.username && !drafts;
  const target = github ? repository(path) : list;

  useEffect(() => {
    let live = true;
    setStatus("Checking connection");
    fail("");
    Promise.all([api.connections(), api.taskExports(project.id)])
      .then(async ([connections, records]) => {
        if (!live) return;
        const account = connections[service];
        setAccount(account);
        record(records);
        if (service === "trello" && account.username) {
          const data = await api.destinations();
          if (live) setBoards(data);
        }
      })
      .catch((e) => {
        if (live) fail(describe(e));
      })
      .finally(() => {
        if (live) setStatus("");
      });
    return () => {
      live = false;
    };
  }, [project.id, service, refresh]);
  useEffect(() => {
    if (!board) return;
    let live = true;
    setStatus("Loading lists");
    fail("");
    api
      .destinations(board)
      .then((data) => {
        if (live) setLists(data);
      })
      .catch((e) => {
        if (live) fail(describe(e));
      })
      .finally(() => {
        if (live) setStatus("");
      });
    return () => {
      live = false;
    };
  }, [board]);
  const exported = (row: string) =>
    history.find((e) => e.service === service && e.destination === target && e.row === row);
  async function connect(remove: boolean) {
    wait(remove ? "Disconnecting" : "Connecting");
    fail("");
    try {
      if (remove) {
        await api.disconnect(service);
        setAccount({ available: true });
        setLists([]);
        setList("");
        setBoard("");
        setBoards([]);
        select([]);
        showDrafts(false);
      } else {
        const { redirect } = await api.startConnection(service, project.id);
        location.assign(redirect);
      }
    } catch (e) {
      fail(describe(e));
    } finally {
      wait("");
    }
  }
  async function send() {
    if (!direct || disabled || busy || !target || !selected.length) return;
    fail("");
    const queue = [...selected];
    try {
      for (const [index, row] of queue.entries()) {
        wait("Creating " + (index + 1) + " of " + queue.length);
        const result = await api.exportTask(
          project.id,
          project.version,
          service,
          target,
          row,
          !!exported(row),
        );
        record((prev) => [result, ...prev.filter((r) => r.key !== result.key)]);
        select((prev) => prev.filter((id) => id !== row));
      }
    } catch (e) {
      fail(describe(e));
      try {
        record(await api.taskExports(project.id));
      } catch {
        /* Keep confirmed links visible. */
      }
    } finally {
      wait("");
    }
  }
  return (
    <Modal
      title={github ? "Create GitHub issues" : "Create Trello cards"}
      icon={Send}
      busy={!!busy}
      close={close}
      wide
    >
      <div className="export-form" aria-busy={!!busy || !!status}>
        <p>
          {direct
            ? "Select unfinished tasks to create. Only the task text will be shared. Check who can see the destination."
            : "Open an unfinished task as a draft and review it in " + name + " before creating it."}
          {!direct && !github ? " The draft includes the BriefReady home link." : ""}
        </p>
        {account?.available && (
          <div className="connect-actions">
            {account.username ? (
              <>
                <span>Connected as {account.username}</span>
                <button
                  type="button"
                  className="text-btn"
                  disabled={!!busy}
                  onClick={() => connect(true)}
                >
                  Disconnect
                </button>
                <button
                  type="button"
                  className="text-btn"
                  disabled={!!busy}
                  onClick={() => {
                    showDrafts(!drafts);
                    select([]);
                  }}
                >
                  {direct ? "Open drafts instead" : "Use connected account"}
                </button>
              </>
            ) : (
              <button
                type="button"
                className="pill small"
                disabled={disabled || !!busy}
                onClick={() => connect(false)}
              >
                <Link2 size={15} />
                Connect {name} for bulk creation
              </button>
            )}
          </div>
        )}
        {status && <Pending label={status} />}
        <fieldset disabled={disabled || !!busy} className="export-fields">
          {github && (
            <label>
              GitHub repository
              <input
                placeholder="owner/repository or a GitHub link"
                autoComplete="off"
                value={path}
                onChange={(e) => {
                  setPath(e.target.value);
                  select([]);
                }}
              />
              {path && !target && <span>Enter a repository link or owner/repository.</span>}
            </label>
          )}
          {direct && !github && !status && !boards.length && !error && (
            <p>No open boards found. Create a board in Trello first.</p>
          )}
          {direct && !github && (
            <>
              <label>
                Trello board
                <select
                  value={board}
                  onChange={(e) => {
                    setBoard(e.target.value);
                    setList("");
                    setLists([]);
                    select([]);
                  }}
                >
                  <option value="">Choose a board</option>
                  {boards.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </label>
              {board && (
                <label>
                  List
                  <select
                    value={list}
                    onChange={(e) => {
                      setList(e.target.value);
                      select([]);
                    }}
                  >
                    <option value="">
                      {!status && !lists.length ? "No open lists" : "Choose a list"}
                    </option>
                    {lists.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </>
          )}
          <div className="export-rows">
            {rows.map((r) => {
              const sent = direct && target ? exported(r.id) : undefined;
              const href = draftUrl(service, path, value(r), location.origin);
              const tooLong = href.length > 7000;
              return (
                <div className="export-row" key={r.id}>
                  {direct ? (
                    <label>
                      <input
                        type="checkbox"
                        checked={selected.includes(r.id)}
                        disabled={!!sent?.url || !target || !!status}
                        onChange={(e) =>
                          select(
                            e.target.checked
                              ? [...selected, r.id]
                              : selected.filter((id) => id !== r.id),
                          )
                        }
                      />
                      <span>{value(r)}</span>
                    </label>
                  ) : (
                    <span>{value(r)}</span>
                  )}
                  {sent?.url ? (
                    <a className="text-btn" href={sent.url} target="_blank" rel="noreferrer">
                      <CheckCircle2 size={15} />
                      View {github ? "issue" : "card"}
                    </a>
                  ) : sent ? (
                    <span className="amber">
                      Check {name} first. Select again after one minute only if missing.
                    </span>
                  ) : (
                    !direct &&
                    (tooLong ? (
                      <small>Shorten this task to open a draft.</small>
                    ) : href && !disabled ? (
                      <a href={href} target="_blank" rel="noreferrer" className="text-btn">
                        Open draft <ArrowUpRight size={14} />
                      </a>
                    ) : (
                      <small>Enter repository first</small>
                    ))
                  )}
                </div>
              );
            })}
            {!rows.length && <p>All tasks are complete.</p>}
          </div>
        </fieldset>
        {error && (
          <p role="alert" className="amber">
            {error}{" "}
            <button
              className="text-btn"
              disabled={!!busy}
              onClick={() => {
                setBoard("");
                setList("");
                select([]);
                reload(refresh + 1);
              }}
            >
              Refresh
            </button>
          </p>
        )}
        <div className="actions justify-end">
          {busy && <Pending label={busy} />}
          <button className="text-btn" disabled={!!busy} onClick={close}>
            Done
          </button>
          {direct && (
            <button
              type="button"
              className="pill small primary"
              disabled={!!busy || !!status || disabled || !target || !selected.length}
              onClick={send}
            >
              Create {selected.length || ""}{" "}
              {github
                ? selected.length === 1
                  ? "issue"
                  : "issues"
                : selected.length === 1
                  ? "card"
                  : "cards"}
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
