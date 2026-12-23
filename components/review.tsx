"use client";

import { useState, useEffect, useRef } from "react";
import { ignoredCount } from "@/lib/intake";
import { languages, questionText, resolveLanguage, type Language } from "@/lib/reply-language";
import Breakdown from "./projects/breakdown";
import { PasteReply, ProjectActions } from "./projects/replies";
import { ClientLink } from "./projects/client-link";
import { ProposalView, downloadTasks } from "./projects/proposal";
import {
  ArrowDown,
  ArrowUp,
  Check,
  MessageSquareText,
  ShieldCheck,
  FileText,
  ListChecks,
  MessageSquare,
  Pencil,
  Plus,
  RotateCcw,
  ScanText,
  Trash2,
} from "lucide-react";
import { fields, fieldLabel, unknownValue, type Field, type Finding } from "@/lib/model";
import {
  type Entry,
  type Question,
  value,
  userEdit,
  activeTask,
  resetRow,
  resetTasks,
  briefText,
  checklistText,
  questions,
  replyText,
} from "@/lib/draft";
import { Source, Citations, type Location, type Locate } from "./source";
import { CopyBar } from "./copy";
import Modal from "./modal";
import { Breadcrumbs } from "./navigation/breadcrumbs";
import type { Project, Analysis, Confirmation } from "@/lib/projects";
import { ScopeActions } from "./projects/scope-actions";
import { SendReply } from "./projects/send-reply";
import { TaskExport } from "./projects/task-export";
import type { Service } from "@/lib/task-exports";
import { download } from "./projects/downloads";
import { useEditor, type Saved } from "./projects/use-editor";
import { AiCheckButton } from "./projects/ai-check";
import { notify } from "./navigation/toasts";
import { Pending } from "./loading";

const tabs = ["Breakdown", "Brief", "Checklist", "Reply"] as const;
type Tab = (typeof tabs)[number];
const icons = [ScanText, FileText, ListChecks, MessageSquare];
type Props = {
  project: Project;
  refresh: (project: Project) => void;
  update: (result: Project) => void;
  onDirty: (dirty: boolean) => void;
  analysis: Analysis;
  onSaved: Saved;
  editRequest: () => void;
  confirm: (options: Confirmation) => void;
};
function tool(label: string, icon: React.ReactNode, run: () => void, disabled = false) {
  return (
    <button className="icon" aria-label={label} title={label} onClick={run} disabled={disabled}>
      {icon}
    </button>
  );
}

function Status({ item }: { item: Finding }) {
  return (
    <span className={"status " + item.status.toLowerCase()}>
      {item.excluded
        ? item.decision === "option"
          ? "Paid option"
          : item.decision === "excluded"
            ? "Out of scope"
            : "Left out by the client"
        : item.issue?.priority === 0
          ? "Conflicting instructions"
          : item.status}
    </span>
  );
}

function ProjectTitle({ title, client }: Pick<Project, "title" | "client">) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [expanded, expand] = useState(false);
  const [clipped, setClipped] = useState(false);
  useEffect(() => {
    const el = heading.current!;
    const observer = new ResizeObserver(() => {
      // Allow for small differences between the font's ink bounds and its line box.
      const lineHeight = parseFloat(getComputedStyle(el).lineHeight);
      if (!expanded) setClipped(el.scrollHeight - el.clientHeight > lineHeight / 2);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [expanded, title]);
  return (
    <div className="project-title">
      <h1 id="project-name" ref={heading} className={expanded ? "expanded" : ""}>
        {title}
        <span className="amber">.</span>
      </h1>
      {clipped && (
        <button
          aria-controls="project-name"
          aria-expanded={expanded}
          className="title-toggle"
          onClick={() => expand((v) => !v)}
        >
          {expanded ? "Show less" : "Show full title"}
        </button>
      )}
      {client && <p>{client}</p>}
    </div>
  );
}

export default function Review({
  project,
  analysis,
  refresh,
  onSaved,
  editRequest,
  confirm,
  update,
  onDirty,
}: Props) {
  const source = project.message + (analysis.thread ?? "");
  const [proposal, showProposal] = useState(false);
  const { original, mode } = analysis;
  const [tab, setTab] = useState<Tab>("Breakdown");
  const [destination, chooseDestination] = useState<Service | null>(null);
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const service = params.get("export");
    if (service !== "github" && service !== "trello") return;
    setTab("Checklist");
    chooseDestination(service);
    window.history.replaceState(window.history.state, "", location.pathname);
  }, []);
  const {
    rows,
    setRows,
    list,
    setList,
    tone,
    setTone,
    format,
    setFormat,
    language,
    setLanguage,
    state,
    error,
    flush,
  } = useEditor(project.id, project.version, analysis.editor, (editor, response) => {
    if (response.questionsChanged) {
      if (link.until) notify("Questions changed. The previous client link is closed.");
      changeLink({ url: "" });
    }
    if (project.approvalUntil && !response.approvalUntil)
      notify("The scope changed. Create a new approval link.");
    onSaved(editor, response);
  });
  const [editing, edit] = useState("");
  const [manualSection, setManualSection] = useState(false);
  const [selection, select] = useState<Location | null>(null);
  const [drawer, showDrawer] = useState(false);
  const [link, changeLink] = useState<{ url: string; until?: string }>({
    url: "",
    until: project.shareUntil,
  });
  const [filter, setFilter] = useState("All");
  const [adding, setAdding] = useState<"brief" | "task" | "question" | null>(null);
  const [addition, setAddition] = useState("");
  const [field, setField] = useState<Field>("Deliverables");
  const partial = mode === "Partial";
  const ignored = ignoredCount(source);
  const linked = original.some((row) => row.quotes.length > 0);
  useEffect(() => {
    onDirty(state !== "Saved" || proposal || !!adding || !!editing);
  }, [state, proposal, adding, editing, onDirty]);
  const selectedCount = list.filter((q) => q.selected && (q.edited ?? q.prompt).trim()).length;
  const detected = resolveLanguage("Auto", project.message, project.history);
  const replyLanguage = language === "Auto" ? detected : language;
  const preview = replyText(list, tone, format, replyLanguage);
  const tasks = rows.filter(activeTask);
  const done = tasks.filter((t) => t.checked).length;
  const change = (id: string, patch: Partial<Entry>) =>
    setRows((old) => old.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const updateQuestion = (key: string, patch: Partial<Question>) =>
    setList((old) => old.map((q) => (q.key === key ? { ...q, ...patch } : q)));
  const locate: Locate = (row, q) => {
    select({ id: row.id, start: q.start, end: q.end });
    if (matchMedia("(max-width: 850px)").matches) showDrawer(true);
  };
  function jump(row: Finding) {
    showDrawer(false);
    setTab("Breakdown");
    setFilter("All");
    edit("");
    requestAnimationFrame(() => {
      const el = document.getElementById(row.id);
      el?.focus({ preventScroll: true });
      el?.scrollIntoView({ block: "center" });
    });
  }
  function switchTab(next: Tab) {
    setTab(next);
    edit("");
    select(null);
    window.scrollTo({ top: 0 });
    requestAnimationFrame(() => document.getElementById("tab-" + next)?.focus({ preventScroll: true }));
  }
  useEffect(() => {
    const command = (e: Event) => {
      const action = (e as CustomEvent<string>).detail;
      if (action === "Conflicts") {
        switchTab("Breakdown");
        setFilter("Conflicts");
      } else if (action === "Copy reply") {
        switchTab("Reply");
        requestAnimationFrame(() =>
          document.querySelector<HTMLButtonElement>(".copy-bar button")?.click(),
        );
      } else if (tabs.includes(action as Tab)) switchTab(action as Tab);
    };
    window.addEventListener("review-command", command);
    return () => window.removeEventListener("review-command", command);
  }, []);
  const sourceView = (
    <Source
      text={source}
      originalLength={project.message.length}
      history={project.history}
      rows={original}
      selected={selection}
      jump={jump}
    />
  );
  function reset() {
    const reply = tab === "Reply";
    confirm({
      title: "Reset " + tab.toLowerCase() + "?",
      detail: reply
        ? "Restore the original questions and their order and selection."
        : "This restores the original " +
          tab.toLowerCase() +
          " and its linked entries, including any task edits.",
      label: "Reset",
      action: () => {
        if (reply) setList(questions(original));
        else setRows(tab === "Brief" ? original : resetTasks(rows));
        edit("");
      },
    });
  }
  function addQuestions(prompts: string[]) {
    const entries = prompts.map((prompt) => ({
      key: "manual-" + crypto.randomUUID(),
      priority: 7,
      prompt,
      reason: "Added by you",
      selected: true,
      added: true,
    }));
    setList((old) => [...old, ...entries]);
  }
  function addItem() {
    if (!addition.trim()) return;
    if (adding === "question") addQuestions([addition.trim()]);
    else {
      const id = "manual-" + crypto.randomUUID();
      setRows((old) => [
        ...old,
        {
          id,
          field: adding === "task" ? "Deliverables" : field,
          name: adding === "task" ? "Custom task" : "Note",
          status: "Missing",
          quotes: [],
          value: addition.trim(),
          added: true,
          task: adding === "task",
        },
      ]);
    }
    setAdding(null);
    setAddition("");
  }
  function reorder(i: number, direction: number) {
    const copy = [...list];
    [copy[i], copy[i + direction]] = [copy[i + direction], copy[i]];
    setList(copy);
  }
  function entry(r: Entry) {
    const check = tab === "Checklist";
    const openEditor = editing === r.id;
    return (
      <div className="edit-row" key={r.id}>
        {check && (
          <input
            aria-label={"Complete " + value(r)}
            type="checkbox"
            checked={!!r.checked}
            onChange={() => change(r.id, { checked: !r.checked })}
          />
        )}
        <div className="flex-1 min-w-0">
          <div className="line-meta">
            {!check && <span>{r.name}</span>}
            {!r.added && !check && <Status item={r} />}
            {userEdit(r) && <span className="amber">Edited by you</span>}
          </div>
          {openEditor ? (
            <textarea
              maxLength={10000}
              autoFocus
              rows={2}
              aria-label={"Edit " + r.name}
              placeholder={unknownValue}
              value={r.edited ?? (r.value === unknownValue ? "" : r.value)}
              onChange={(e) => change(r.id, { edited: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === "Escape") edit("");
              }}
            />
          ) : (
            <div
              className={
                "entry-value " +
                (r.checked && check
                  ? "line-through text-secondary"
                  : value(r) === unknownValue
                    ? "text-secondary"
                    : "")
              }
            >
              {value(r)}
            </div>
          )}
          <Citations row={r} locate={locate} />
        </div>
        <div className="tools">
          {openEditor
            ? tool("Done", <Check />, () => edit(""))
            : tool("Edit " + r.name, <Pencil />, () => {
                setManualSection(!!userEdit(r));
                edit(r.id);
              })}
          {!r.added &&
            (userEdit(r) || r.skipTask) &&
            tool("Reset " + r.name, <RotateCcw />, () => {
              setRows((old) => old.map((row) => (row.id === r.id ? resetRow(r) : row)));
              edit("");
            })}
          {tool("Remove " + r.name, <Trash2 />, () => {
            change(r.id, check ? { skipTask: true } : { deleted: true });
            edit("");
          })}
        </div>
      </div>
    );
  }
  const add = (kind: NonNullable<typeof adding>) => (
    <button
      className="text-btn"
      onClick={() => {
        setAdding(kind);
        setAddition("");
        setField("Deliverables");
      }}
    >
      <Plus size={16} />
      Add {kind === "brief" ? "entry" : kind}
    </button>
  );
  const controls = (
    <div className="editor-controls">
      {add(tab === "Reply" ? "question" : tab === "Brief" ? "brief" : "task")}
      <button className="text-btn" onClick={reset}>
        <RotateCcw size={14} />
        Reset {tab.toLowerCase()}
      </button>
    </div>
  );

  if (proposal)
    return <ProposalView project={project} close={() => showProposal(false)} saved={refresh} />;
  return (
    <div className="review-shell">
      <div className="save-row">
        <Breadcrumbs project={project.title} section={tab} onProject={() => switchTab("Breakdown")} />
        <div role="status" className="flex items-center gap-2">
          {state === "Saved" ? (
            <>
              <Check size={14} />
              <span className="max-[385px]:sr-only">Saved</span>
            </>
          ) : state === "Saving" ? (
            <Pending label="Saving" announce={false} />
          ) : state === "Conflict" ? (
            "Newer changes found"
          ) : (
            state
          )}
        </div>
      </div>
      {error && (
        <div className="notice" role="alert">
          {error}{" "}
          {state === "Conflict" ? (
            <button className="underline" onClick={() => location.reload()}>
              Reload
            </button>
          ) : (
            <button className="underline" onClick={() => flush()}>
              Retry save
            </button>
          )}
        </div>
      )}

      <header className="project-heading">
        <ProjectTitle title={project.title} client={project.client} />
        <ProjectActions
          project={project}
          disabled={state !== "Saved"}
          proposal={() => {
            showProposal(true);
            window.scrollTo(0, 0);
          }}
        >
          <AiCheckButton
            project={project}
            source={source}
            disabled={state !== "Saved"}
            questions={list}
            checked={refresh}
            add={(prompts) => {
              addQuestions(prompts);
              switchTab("Reply");
              notify(
                prompts.length === 1
                  ? "Question added to your reply."
                  : prompts.length + " questions added to your reply.",
              );
            }}
          />
        </ProjectActions>
      </header>
      {partial && (
        <p className="notice" role="alert">
          The extra AI check couldn’t finish. You can still review the brief and edit your reply.
        </p>
      )}
      <div className="review-grid">
        <aside className="request-panel" aria-label="Client conversation">
          <div className="request-content">
            <div className="aside-title">
              <h2>
                <MessageSquareText size={18} />
                {analysis.thread ? "Conversation" : "Client message"}
              </h2>
              <button className="text-btn" disabled={state !== "Saved"} onClick={editRequest}>
                <Pencil size={14} />
                Edit
              </button>
            </div>
            {sourceView}
            {linked && <p className="hint">Select an underlined phrase to find it in the review.</p>}
          </div>
          <div className="request-actions">
            <button
              className="view-message"
              onClick={() => {
                select(null);
                showDrawer(true);
              }}
            >
              <MessageSquareText size={16} />
              {analysis.thread ? "Conversation" : "Client message"}
            </button>
            <PasteReply project={project} disabled={state !== "Saved"} update={update} />
          </div>
          <details className="review-method">
            <summary>
              {mode === "Partial"
                ? "Standard review · AI unavailable"
                : mode === "Standard"
                  ? "Standard review"
                  : "AI review"}
            </summary>
            <p>
              {mode === "AI assisted"
                ? "Open AI check to see each suggestion alongside your client’s words. Choose which questions to add to your reply."
                : "Check what your client asked for, what’s missing and which details conflict. Select an underlined phrase to see it in your review."}
            </p>
          </details>
          {ignored > 0 && (
            <span className="safety">
              <ShieldCheck size={15} />
              {ignored} suspicious {ignored === 1 ? "instruction" : "instructions"} ignored
            </span>
          )}
        </aside>
        <div className="review-body min-w-0">
          <div className="tabstrip">
            <div role="tablist" aria-label="Review sections" className="tabs">
              {tabs.map((name, i) => {
                const Icon = icons[i];
                return (
                  <button
                    key={name}
                    role="tab"
                    id={"tab-" + name}
                    aria-selected={tab === name}
                    tabIndex={tab === name ? 0 : -1}
                    aria-controls="panel"
                    onClick={() => switchTab(name)}
                    onKeyDown={(e) => {
                      if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
                        e.preventDefault();
                        switchTab(tabs[(i + (e.key === "ArrowLeft" ? 3 : 1)) % 4]);
                      }
                    }}
                  >
                    <Icon size={16} />
                    {name}
                  </button>
                );
              })}
            </div>
          </div>
          <div key={tab} id="panel" role="tabpanel" aria-labelledby={"tab-" + tab}>
            {tab === "Breakdown" && (
              <Breakdown
                source={source}
                rows={original}
                actions={(row) => (
                  <ScopeActions
                    row={row.id}
                    project={project}
                    disabled={state !== "Saved"}
                    update={update}
                  />
                )}
                previous={project.history?.at(-1)?.before}
                partial={partial}
                filter={filter}
                setFilter={setFilter}
                locate={locate}
                reply={() => switchTab("Reply")}
                brief={() => switchTab("Brief")}
              />
            )}
            {tab === "Brief" && (
              <>
                <div className="subheading">
                  <h2>Draft brief</h2>
                  <p>
                    Edit the details below to update your task list. Your client’s original message stays
                    the same.
                  </p>
                </div>
                {controls}
                {fields.map((group) => {
                  const entries = rows.filter((r) => r.field === group && !r.deleted);
                  return (
                    entries.length > 0 && (
                      <div key={group}>
                        <h3 className="group-label">{fieldLabel(group)}</h3>
                        {entries.map(entry)}
                      </div>
                    )
                  );
                })}
                {!rows.some((r) => !r.deleted) && (
                  <p className="empty">No entries. Add an entry or reset the brief.</p>
                )}
                {rows.some((r) => !r.deleted) && (
                  <button
                    type="button"
                    className="pill small mt-5"
                    onClick={() => download(project.title + " - brief.md", briefText(rows, "Markdown"))}
                  >
                    Download Markdown
                  </button>
                )}
                <CopyBar
                  name="brief"
                  text={rows.some((r) => !r.deleted) ? briefText(rows, format) : ""}
                  format={format}
                  change={setFormat}
                />
              </>
            )}
            {tab === "Checklist" && (
              <>
                <div className="subheading">
                  <h2>Task checklist</h2>
                  <p>
                    {done} of {tasks.length} complete. Your additions are listed separately from work the
                    client requested.
                  </p>
                </div>
                {controls}
                {[false, true].map((manual) => {
                  const section = rows.filter((r) =>
                    r.id === editing && r.task
                      ? manualSection === manual
                      : activeTask(r) && !!userEdit(r) === manual,
                  );
                  return (
                    section.length > 0 && (
                      <div key={String(manual)}>
                        <h3 className="group-label">{manual ? "Edited by you" : "Confirmed work"}</h3>
                        {section.map(entry)}
                      </div>
                    )
                  );
                })}
                {tasks.length > 0 && (
                  <div className="actions">
                    <TaskExport
                      project={project}
                      tasks={tasks}
                      disabled={state !== "Saved" || project.archived}
                      destination={destination}
                      choose={chooseDestination}
                    />
                    <button
                      type="button"
                      className="pill small mt-5"
                      onClick={() => downloadTasks(rows, project.title)}
                    >
                      Download CSV
                    </button>
                    <button
                      type="button"
                      className="pill small mt-5"
                      onClick={() =>
                        download(project.title + " - checklist.md", checklistText(rows, "Markdown"))
                      }
                    >
                      Download Markdown
                    </button>
                  </div>
                )}
                {!tasks.length && !editing && (
                  <p className="empty">No tasks yet. Add a task or check the brief.</p>
                )}
                {rows.some((r) => r.excluded && !r.deleted) && (
                  <div>
                    <h3 className="group-label">Outside the base scope</h3>
                    {rows
                      .filter((r) => r.excluded && !r.deleted)
                      .map((r) => (
                        <p key={r.id} className="excluded">
                          {value(r)} {userEdit(r) && <span className="amber"> · Edited by you</span>}
                        </p>
                      ))}
                  </div>
                )}
                <CopyBar
                  name="checklist"
                  text={
                    tasks.length || rows.some((r) => r.excluded && !r.deleted)
                      ? checklistText(rows, format)
                      : ""
                  }
                  format={format}
                  change={setFormat}
                />
              </>
            )}
            {tab === "Reply" && (
              <>
                <div className="subheading">
                  <h2>Reply to your client</h2>
                  <p>
                    {list.length > 0 ? selectedCount + " of " + list.length + " selected. " : ""}Choose
                    the questions to share by link or copy into a message.
                  </p>
                </div>
                <div className="reply-language">
                  <label>
                    Reply language
                    <select value={language} onChange={(e) => setLanguage(e.target.value as Language)}>
                      {languages.map((l) => (
                        <option key={l} value={l}>
                          {l === "Auto" ? "Auto · " + detected : l}
                        </option>
                      ))}
                    </select>
                  </label>
                  <p>
                    Your edits and custom questions keep their wording. Changing shared questions closes
                    the current link.
                  </p>
                </div>
                {controls}

                {!list.length && (
                  <p className="empty">No open questions found. Add your own if needed.</p>
                )}
                {list.map((q, i) => (
                  <div key={q.key} className="edit-row question">
                    <input
                      type="checkbox"
                      aria-label={"Include question " + (i + 1)}
                      checked={q.selected}
                      onChange={() => updateQuestion(q.key, { selected: !q.selected })}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="line-meta">
                        {q.priority === 0
                          ? "Conflict"
                          : q.priority < 5
                            ? "Ask before pricing"
                            : "Follow-up"}
                        {(q.added || q.edited !== undefined) && (
                          <span className="amber">Edited by you</span>
                        )}
                      </div>
                      {editing === q.key ? (
                        <textarea
                          maxLength={10000}
                          autoFocus
                          rows={3}
                          aria-label="Question text"
                          value={questionText(q, replyLanguage)}
                          onChange={(e) => updateQuestion(q.key, { edited: e.target.value })}
                        />
                      ) : (
                        <p className={!q.selected ? "text-secondary" : ""}>
                          {questionText(q, replyLanguage).trim() || "Empty question · omitted"}
                        </p>
                      )}
                      <div className="reason">{q.reason}</div>
                    </div>
                    <div className="tools">
                      {editing === q.key
                        ? tool("Done", <Check />, () => edit(""))
                        : tool("Edit question " + (i + 1), <Pencil />, () => edit(q.key))}
                      {list.length > 1 && tool("Move up", <ArrowUp />, () => reorder(i, -1), i === 0)}
                      {list.length > 1 &&
                        tool("Move down", <ArrowDown />, () => reorder(i, 1), i === list.length - 1)}
                      {q.added &&
                        tool("Remove question", <Trash2 />, () =>
                          setList((old) => old.filter((item) => item.key !== q.key)),
                        )}
                    </div>
                  </div>
                ))}
                <ClientLink
                  link={link}
                  change={changeLink}
                  project={project}
                  disabled={state !== "Saved"}
                  selected={selectedCount}
                />
                <div className="preview-heading">
                  <h3>Reply preview</h3>
                  <div className="segmented">
                    {(["Chat", "Email", "Firm boundary"] as const).map((t) => (
                      <button key={t} aria-pressed={tone === t} onClick={() => setTone(t)}>
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
                <div className={"reply-frame " + (tone === "Email" ? "mail" : "chat")}>
                  <small>{tone === "Email" ? "Email to client" : "Message to client"}</small>
                  <div className="preview">{preview || "Select a question to preview a reply."}</div>
                </div>
                {state === "Saved" && (
                  <SendReply
                    text={replyText(list, tone, "Plain text", replyLanguage)}
                    language={replyLanguage}
                    link={link}
                    title={project.title}
                  />
                )}
                <CopyBar name="reply" text={preview} format={format} change={setFormat} />
              </>
            )}
          </div>
        </div>
      </div>
      {drawer && (
        <Modal
          icon={ScanText}
          title={analysis.thread ? "Conversation" : "Client message"}
          drawer
          close={() => showDrawer(false)}
        >
          {sourceView}
          <button
            className="pill small"
            disabled={state !== "Saved"}
            onClick={() => {
              showDrawer(false);
              editRequest();
            }}
          >
            <Pencil size={14} />
            Edit request
          </button>
        </Modal>
      )}
      {adding && (
        <Modal
          icon={Plus}
          title={"Add " + (adding === "brief" ? "entry" : adding)}
          close={() => setAdding(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addItem();
            }}
          >
            {adding === "brief" && (
              <select
                aria-label="Brief section"
                className="field-select"
                value={field}
                onChange={(e) => setField(e.target.value as Field)}
              >
                {fields.map((f) => (
                  <option key={f} value={f}>
                    {fieldLabel(f)}
                  </option>
                ))}
              </select>
            )}
            <textarea
              maxLength={10000}
              autoFocus
              aria-label="New text"
              placeholder={
                adding === "question" ? "What else would you like to ask?" : "Describe the work…"
              }
              rows={4}
              value={addition}
              onChange={(e) => setAddition(e.target.value)}
            />
            <div className="actions justify-end mt-5">
              <button type="button" className="text-btn" onClick={() => setAdding(null)}>
                Cancel
              </button>
              <button className="pill small primary" disabled={!addition.trim()}>
                Add
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
