"use client";

import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  FileText,
  LoaderCircle,
  LockKeyhole,
  Replace,
  Save,
  Sparkles,
} from "lucide-react";
import { api, describe } from "@/lib/api";
import { limit, validate } from "@/lib/model";
import type { Project, ProjectInput } from "@/lib/projects";
import { useAccount } from "../workspace";
import Modal from "../modal";
import { cleanThread } from "@/lib/intake";
import { IntakeTools } from "../intake-tools";
import { takeMessage } from "@/lib/preview";
import { Breadcrumbs } from "../navigation/breadcrumbs";
import { ReviewProgress } from "../loading";
import { AiConsent } from "./ai-consent";

export default function Composer({ project, cancel }: { project?: Project; cancel?: () => void }) {
  const { ai } = useAccount();
  const [title, setTitle] = useState(project?.title ?? "");
  const [client, setClient] = useState(project?.client ?? "");
  const [message, setMessage] = useState(project?.message ?? "");
  const [assisted, setAssisted] = useState(false);
  const [consent, setConsent] = useState(false);
  const [pending, setPending] = useState<ProjectInput["mode"] | null>(null);
  const [replace, setReplace] = useState(false);
  const [error, setError] = useState("");
  const [destination, setDestination] = useState("");
  useEffect(() => {
    if (!project && new URLSearchParams(location.search).get("from") === "preview") {
      const previous = takeMessage();
      if (previous) setMessage(previous);
      window.history.replaceState(window.history.state, "", location.pathname);
    }
  }, [project]);
  const dirty =
    title !== (project?.title ?? "") ||
    client !== (project?.client ?? "") ||
    message !== (project?.message ?? "");
  useEffect(() => {
    if (destination) {
      location.replace(destination);
      return;
    }
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, destination]);
  async function save(mode: ProjectInput["mode"], confirmed = false) {
    if (pending) return;
    setError("");
    const source = mode === "draft" ? message : cleanThread(message).text;
    const error = validate(source);
    if (!title.trim()) return setError("Give this project a name.");
    if (error && (mode !== "draft" || message.length > limit)) return setError(error);
    if (mode === "ai" && (!ai || !consent))
      return setError("Confirm that AI can review this message or choose Standard.");
    if (project?.review && !confirmed) {
      setReplace(true);
      return;
    }
    setReplace(false);
    setPending(mode);
    const data: ProjectInput = {
      title,
      client,
      message: source,
      mode,
      ...(mode === "ai" ? { consent } : {}),
    };
    try {
      const result = project
        ? await api.revise(project.id, project.version, data)
        : await api.create(data);
      setDestination(mode === "draft" ? "/workspace" : "/workspace/" + result.id);
    } catch (err) {
      setPending(null);
      setError(describe(err));
    }
  }
  const mode = assisted ? "ai" : "standard";
  return (
    <div className="composer-shell">
      <Breadcrumbs
        project={project?.title}
        section={project?.review ? "Edit request" : project ? "Draft" : "New project"}
        onProject={cancel}
      />
      <form
        aria-busy={!!pending}
        className="compose composer"
        onSubmit={(e) => {
          e.preventDefault();
          void save(mode);
        }}
      >
        <div className="compose-left">
          {cancel && (
            <button type="button" className="text-btn" disabled={!!pending} onClick={cancel}>
              <ArrowLeft size={15} />
              Cancel changes
            </button>
          )}
          <h1>
            {project ? "Edit request" : "New project"}
            <span className="amber">.</span>
          </h1>
          <p>
            Name the project and paste the message as you received it. You can save a draft and come back
            later.
          </p>
          <div className="form-stack project-fields">
            <label>
              Project name
              <input
                required
                maxLength={100}
                placeholder="Give your project a name"
                readOnly={!!pending}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
            <label>
              Client <small>Optional</small>
              <input
                placeholder="Name or company"
                maxLength={100}
                readOnly={!!pending}
                value={client}
                onChange={(e) => setClient(e.target.value)}
              />
            </label>
          </div>
        </div>
        <section className="compose-right">
          <div className="flex justify-between items-center mb-4">
            <label htmlFor="message" className="display">
              Client message
            </label>
            <span className={"counter " + (message.length > limit ? "amber" : "")}>
              {message.length.toLocaleString("en-US")} / 10,000
            </span>
          </div>
          <textarea
            id="message"
            spellCheck="false"
            autoComplete="off"
            readOnly={!!pending}
            placeholder="Paste a client email, chat or project request here…"
            aria-invalid={message.length > limit}
            aria-describedby="input-hint"
            value={message}
            onChange={(e) => {
              setMessage(e.target.value);
              setError("");
              setConsent(false);
            }}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                e.preventDefault();
                void save(mode);
              }
            }}
          />
          <IntakeTools
            target="message"
            text={message}
            set={(s) => {
              setMessage(s);
              setConsent(false);
              setError("");
            }}
          />
          <div id="input-hint">
            {message.length > limit ? (
              <p role="alert" className="amber">
                {validate(message)}
              </p>
            ) : (
              <p className="flex items-center gap-2">
                <LockKeyhole size={13} />
                Remove sensitive details before saving.
              </p>
            )}
          </div>
          {ai && (
            <>
              <div className="mode-line">
                <span className="eyebrow">Review options</span>
                <div className="segmented">
                  <button
                    type="button"
                    aria-pressed={!assisted}
                    disabled={!!pending}
                    onClick={() => {
                      setAssisted(false);
                      setConsent(false);
                    }}
                  >
                    <FileText size={15} />
                    Standard
                  </button>
                  <button
                    type="button"
                    aria-pressed={assisted}
                    disabled={!!pending}
                    onClick={() => setAssisted(true)}
                  >
                    <Sparkles size={14} />
                    AI
                  </button>
                </div>
              </div>
              <div className="privacy">
                {assisted ? (
                  <AiConsent
                    content="message"
                    checked={consent}
                    disabled={!!pending}
                    onChange={setConsent}
                  />
                ) : (
                  <p>Your message stays in BriefReady.</p>
                )}
              </div>
            </>
          )}
          {error && (
            <p className="amber mt-4" role="alert">
              {error}
            </p>
          )}
          <div className="composer-actions flex items-center justify-between pt-6 gap-3">
            {!project?.review ? (
              <button
                type="button"
                className="text-btn"
                disabled={!!pending}
                onClick={() => save("draft")}
              >
                <Save size={15} />
                Save draft
              </button>
            ) : (
              <span />
            )}
            <button className="pill primary" disabled={!!pending || (assisted && !consent)}>
              {pending ? (
                <>
                  {pending === "draft" ? "Saving…" : "Reviewing…"}
                  <LoaderCircle className="animate-spin" size={17} />
                </>
              ) : (
                <>
                  Review request <ArrowRight size={18} />
                </>
              )}
            </button>
          </div>
        </section>
        {replace && (
          <Modal
            icon={Replace}
            destructive
            title="Replace the saved review?"
            close={() => setReplace(false)}
          >
            <p>Reviewing the new message will replace the current brief, tasks, questions and edits.</p>
            <div className="actions mt-6 justify-end">
              <button type="button" className="text-btn" onClick={() => setReplace(false)}>
                Cancel
              </button>
              <button type="button" className="pill small primary" onClick={() => save(mode, true)}>
                Replace review
              </button>
            </div>
          </Modal>
        )}
      </form>
      {pending && <ReviewProgress draft={pending === "draft"} />}
    </div>
  );
}
