"use client";

import { useState } from "react";
import { ArrowRight, ChevronDown, RefreshCw, Sparkles } from "lucide-react";
import { api, describe, RequestError } from "@/lib/api";
import type { Project, AiCheck } from "@/lib/projects";
import type { Question } from "@/lib/draft";
import { fieldLabel } from "@/lib/model";
import { useAccount } from "../workspace";
import { Pending } from "../loading";
import Modal from "../modal";
import { AiConsent } from "./ai-consent";

type Props = {
  project: Project;
  source: string;
  disabled: boolean;
  questions: Question[];
  checked: (project: Project) => void;
  add: (prompts: string[]) => void;
};

export function AiCheckButton(props: Props) {
  const { ai } = useAccount();
  const { project, disabled, source } = props;
  const report = project.review?.aiCheck;
  const [open, setOpen] = useState(false);
  if (!ai && !report) return null;
  return (
    <>
      <button
        type="button"
        className="ai-trigger"
        disabled={disabled}
        title={report ? "View saved AI check" : "Check for missed details and conflicts"}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <Sparkles size={16} /> AI check
        {report && !report.stale && <span aria-hidden="true" />}
      </button>
      {open && <CheckDialog {...props} available={ai} close={() => setOpen(false)} />}
    </>
  );
}

function CheckDialog({
  project,
  source,
  checked,
  add,
  questions,
  available,
  close,
  disabled,
}: Props & { available: boolean; close: () => void }) {
  const report = project.review?.aiCheck;
  const [confirm, setConfirm] = useState(!report);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(false);
  const canRun = available && !project.archived;
  const restriction = project.archived
    ? "Restore this project to run a new check."
    : "AI checks are currently unavailable.";

  async function run() {
    if (!canRun || !consent || busy || disabled || conflict) return;
    setBusy(true);
    setError("");
    try {
      const result = await api.aiCheck(project.id, project.version, consent);
      checked(result);
      setConfirm(false);
      setConsent(false);
    } catch (e) {
      setConflict(e instanceof RequestError && e.status === 409);
      setError(describe(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal icon={Sparkles} title="AI check" close={close} busy={busy} wide>
      {confirm || !report ? (
        <div className="ai-confirm" aria-busy={busy}>
          <p>
            Find conflicting details and questions worth asking before you quote. Your brief, tasks and
            existing reply stay as you left them.
          </p>
          {canRun ? (
            <>
              <details>
                <summary>
                  Preview the conversation <ChevronDown size={16} />
                </summary>
                <p>{source}</p>
              </details>
              <AiConsent
                content="conversation"
                checked={consent}
                disabled={busy || conflict}
                onChange={setConsent}
              />
              {error && <p role="alert">{error}</p>}
              <div className="actions justify-end">
                {report && (
                  <button
                    className="text-btn"
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setConfirm(false);
                      setConsent(false);
                    }}
                  >
                    View last check
                  </button>
                )}
                {conflict ? (
                  <button className="pill small primary" onClick={() => location.reload()}>
                    Reload project
                  </button>
                ) : (
                  <button
                    type="button"
                    className="pill small primary"
                    disabled={!consent || busy || disabled}
                    onClick={run}
                  >
                    {busy ? (
                      <Pending label="Checking conversation" />
                    ) : (
                      <>
                        <Sparkles size={15} />
                        Run AI check
                      </>
                    )}
                  </button>
                )}
              </div>
            </>
          ) : (
            <p>{restriction}</p>
          )}
        </div>
      ) : (
        <Report
          report={report}
          stale={!!report.stale}
          questions={questions}
          runAgain={
            canRun
              ? () => {
                  setError("");
                  setConfirm(true);
                }
              : undefined
          }
          add={(prompts) => {
            close();
            add(prompts);
          }}
        />
      )}
    </Modal>
  );
}

function normalize(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[?\s]+$/, "");
}

function Report({
  report,
  stale,
  questions,
  runAgain,
  add,
}: {
  report: AiCheck;
  stale: boolean;
  questions: Question[];
  runAgain?: () => void;
  add: Props["add"];
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const existing = new Set(
    questions.flatMap((q) => [normalize(q.prompt), normalize(q.edited ?? q.prompt)]),
  );
  const open = report.items.filter((item) => item.status === "Unclear");
  const clear = report.items.filter((item) => item.status === "Confirmed");
  const room = 500 - questions.length;
  const shown = new Set<string>();
  return (
    <div className="ai-results">
      <div className="ai-result-head">
        <span>
          Checked{" "}
          {new Date(report.checkedAt).toLocaleString(undefined, {
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
          })}
        </span>
        {runAgain && (
          <button type="button" className="text-btn" onClick={runAgain}>
            <RefreshCw size={14} />
            Check again
          </button>
        )}
      </div>
      {stale && (
        <p className="ai-stale">
          The conversation has changed since this check. Run it again to include the latest messages.
        </p>
      )}
      <h3>
        {open.length
          ? open.length + (open.length === 1 ? " detail to clarify" : " details to clarify")
          : "No additional questions found"}
      </h3>
      <p>
        {open.length && !stale
          ? "Select questions to add to your draft. You decide what to send."
          : "Check the original wording before you quote."}
      </p>
      {open.map(({ quote, field, question }) => {
        const prompt = question?.trim();
        const unique = prompt && !shown.has(normalize(prompt));
        if (prompt) shown.add(normalize(prompt));
        const included = prompt && existing.has(normalize(prompt));
        return (
          <article key={quote} className="ai-suggestion">
            <small>{fieldLabel(field)}</small>
            <blockquote>“{quote}”</blockquote>
            {prompt &&
              unique &&
              (included || stale ? (
                <p>
                  {prompt} {included && <span>In reply</span>}
                </p>
              ) : (
                <label>
                  <input
                    type="checkbox"
                    checked={selected.includes(prompt)}
                    disabled={selected.length >= room && !selected.includes(prompt)}
                    onChange={(e) =>
                      setSelected(
                        e.target.checked ? [...selected, prompt] : selected.filter((q) => q !== prompt),
                      )
                    }
                  />
                  {prompt}
                </label>
              ))}
          </article>
        );
      })}
      {clear.length > 0 && (
        <details open={!open.length}>
          <summary>
            Other details found ({clear.length}) <ChevronDown size={15} />
          </summary>
          {clear.map(({ quote, field }) => (
            <div key={quote}>
              <small>{fieldLabel(field)}</small>
              <blockquote>“{quote}”</blockquote>
            </div>
          ))}
        </details>
      )}
      {!stale &&
        open.length > 0 &&
        (room <= 0 ? (
          <p>Remove a question from Reply before adding more.</p>
        ) : (
          <div className="ai-add">
            <span>{selected.length} selected</span>
            <button
              type="button"
              className="pill primary small"
              disabled={!selected.length}
              onClick={() => add(selected)}
            >
              Add to reply <ArrowRight size={15} />
            </button>
          </div>
        ))}
    </div>
  );
}
