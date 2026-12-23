"use client";

import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  FileText,
  ListChecks,
  MessageCircle,
  Pencil,
  LockKeyhole,
  RotateCcw,
} from "lucide-react";
import { api, describe } from "@/lib/api";
import { questions, activeTask, replyText } from "@/lib/draft";
import { limit, validate, type Finding } from "@/lib/model";
import { carryMessage } from "@/lib/preview";
import { cleanThread } from "@/lib/intake";
import { detectLanguage } from "@/lib/reply-language";
import { Insights, Risk } from "./insights";
import { IntakeTools } from "./intake-tools";
import { Skeleton } from "./loading";

const features = [
  {
    title: "Brief",
    icon: FileText,
    description:
      "See the work, dates and budget your client mentioned. Follow each detail back to the original message.",
  },
  {
    title: "Checklist",
    icon: ListChecks,
    description:
      "Keep confirmed tasks in one list. Anything the client ruled out stays separate, so you can check what your price covers.",
  },
  {
    title: "Reply",
    icon: MessageCircle,
    description:
      "Get a short list of questions, with conflicting instructions first. In your project you can edit the wording and choose chat or email.",
  },
];
function Evidence({ row, source, label }: { row: Finding; source: string; label: string }) {
  if (!row.quotes.length) return <span>{label}</span>;
  return (
    <details className="preview-evidence">
      <summary>{label}</summary>
      {row.quotes.map((q) => (
        <p key={q.start}>
          {q.start > 45 ? "…" : ""}
          {source.slice(Math.max(0, q.start - 45), q.start)}
          <mark>{q.text}</mark>
          {source.slice(q.end, q.end + 45)}
          {q.end + 45 < source.length ? "…" : ""}
        </p>
      ))}
    </details>
  );
}
function PreviewContent({ rows, view, source }: { rows: Finding[]; view: number; source: string }) {
  if (view === 2) {
    const reply = replyText(questions(rows), "Chat", "Plain text", detectLanguage(source));
    return (
      <p className="preview-reply">
        {reply || "We didn’t spot any open questions. Check the message once more before quoting."}
      </p>
    );
  }
  const confirmed = rows.filter((r) => r.status === "Confirmed" && !r.excluded);
  const list = view === 1 ? rows.filter(activeTask) : confirmed;
  const excluded = rows.filter((r) => r.excluded);
  const missing = rows.filter((r) => r.status !== "Confirmed");
  return (
    <>
      {list.length === 0 && (
        <p>We couldn’t identify confirmed work yet. Open Reply to see what to ask.</p>
      )}
      {list.map((row) => (
        <div key={row.id} className={"preview-entry " + (view === 1 ? "preview-task" : "")}>
          {view === 1 ? <Check size={16} /> : <small>{row.name}</small>}
          <Evidence row={row} source={source} label={row.value} />
        </div>
      ))}
      {!!excluded.length && (
        <div className="preview-entry">
          <small>Left out</small>
          {excluded.map((row) => (
            <Evidence key={row.id} row={row} source={source} label={row.value} />
          ))}
        </div>
      )}
      {view === 0 && !!missing.length && (
        <div className="preview-entry">
          <small>Still to confirm</small>
          {missing.map((row) => (
            <div key={row.id}>
              <Risk row={row} /> {row.name}
              {row.quotes[0] && <Evidence row={row} source={source} label="Show source" />}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
export function Preview() {
  const [message, setMessage] = useState("");
  const [rows, setRows] = useState<Finding[] | null>(null);
  const [view, setView] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function preview() {
    if (busy) return;
    const source = cleanThread(message).text;
    const error = validate(source);
    if (error) {
      setError(error);
      return;
    }
    setBusy(true);
    setError("");
    try {
      setRows((await api.preview(source)).findings);
      setView(0);
    } catch (e) {
      setError(describe(e));
    } finally {
      setBusy(false);
    }
  }
  function reset(clear = false) {
    setError("");
    setRows(null);
    if (clear) setMessage("");
    requestAnimationFrame(() =>
      document.getElementById("preview-message")?.focus({ preventScroll: true }),
    );
  }
  function transfer() {
    try {
      carryMessage(cleanThread(message).text);
      location.assign("/workspace/new?from=preview");
    } catch {
      setError("Your browser couldn’t carry the message over. Copy it before opening a project.");
    }
  }
  return (
    <section className="fold try-section">
      <div className="wrap try-layout">
        <div>
          <div className="eyebrow section-label">What you get</div>
          <h2>
            One message<span className="amber">.</span>
            <br />
            Three useful drafts<span className="amber">.</span>
          </h2>
          <div className="benefits">
            {features.map(({ title, description, icon: Icon }) => (
              <div key={title}>
                <Icon size={20} strokeWidth={1.6} />
                <div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div id="preview" className="trial" tabIndex={-1}>
          <div className="trial-head">
            <span className="eyebrow">{rows ? "Your preview" : "Try it now"}</span>
            {rows ? (
              <button className="subtle-action" onClick={() => reset(true)}>
                <RotateCcw size={13} />
                Start over
              </button>
            ) : (
              <span>No account needed</span>
            )}
          </div>
          {busy ? (
            <Skeleton type="preview" />
          ) : !rows ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void preview();
              }}
            >
              <label htmlFor="preview-message">What did your client say?</label>
              <textarea
                autoComplete="off"
                id="preview-message"
                placeholder="Paste a client email or chat message…"
                spellCheck="false"
                rows={7}
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  setError("");
                }}
              />
              <IntakeTools target="preview-message" text={message} set={setMessage} />
              <div className="trial-hint">
                <LockKeyhole size={14} />
                <span>We don’t save previews. Leave out private details.</span>
                <span>
                  {message.length.toLocaleString("en-US")} / {limit.toLocaleString("en-US")}
                </span>
              </div>
              <button className="pill primary" disabled={busy}>
                Preview my brief <ArrowRight size={17} />
              </button>
            </form>
          ) : (
            <>
              <Insights rows={rows} source={cleanThread(message).text} />
              <div className="preview-choices" role="group" aria-label="Your preview">
                {features.map(({ title }, i) => (
                  <button key={title} aria-pressed={view === i} onClick={() => setView(i)}>
                    {title}
                  </button>
                ))}
              </div>
              <div
                className="trial-result"
                key={view}
                tabIndex={0}
                aria-label={features[view].title + " preview"}
                aria-live="polite"
              >
                <PreviewContent rows={rows} view={view} source={cleanThread(message).text} />
              </div>
              <div className="trial-bottom">
                <button className="subtle-action" onClick={() => reset()}>
                  <Pencil size={14} />
                  Edit message
                </button>
                <button className="pill small primary" onClick={transfer}>
                  Use in a project <ArrowUpRight size={15} />
                </button>
              </div>
            </>
          )}
          {error && (
            <div className="amber mt-4" role="alert">
              {error}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
