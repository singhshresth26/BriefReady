"use client";
import { useEffect, useState } from "react";
import { initialProposal, scopeFor, stages, type Receipt } from "@/lib/proposal";
import { Statement } from "../statement";
import { ApprovalLink } from "./approval-link";
import { calendar, download } from "./downloads";
import Modal from "../modal";
import { ArrowLeft, Printer, Save, Plus, X, FileWarning } from "lucide-react";
import type { Project, Proposal } from "@/lib/projects";
import { activeTask, value, type Entry } from "@/lib/draft";
import { api, describe } from "@/lib/api";
import { Breadcrumbs } from "../navigation/breadcrumbs";
import { Pending } from "../loading";
import { notify } from "../navigation/toasts";

function cell(text: string) {
  const safe = /^\s*[=+@\-\t\r]/.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}
export function downloadTasks(rows: Entry[], title: string) {
  const lines = [
    ["Task", "Status"],
    ...rows.filter(activeTask).map((row) => [value(row), row.checked ? "Done" : "Open"]),
  ];
  download(
    title + " - checklist.csv",
    "\uFEFF" + lines.map((row) => row.map(cell).join(",")).join("\r\n"),
    "text/csv",
  );
}
export function ProposalView({
  project,
  close,
  saved,
}: {
  project: Project;
  close: () => void;
  saved: (p: Project) => void;
}) {
  const [data, edit] = useState(() => initialProposal(project));
  const [pending, wait] = useState<"save" | "print" | null>(null);
  const busy = pending !== null;
  const [error, fail] = useState("");
  const [dirty, mark] = useState(false);
  const [receipt, view] = useState<Receipt | null>(null);
  const scope = scopeFor(project, data);
  const approved = project.approvals?.find((r) => JSON.stringify(r.scope) === JSON.stringify(scope));
  const unresolved = project.review!.original.filter((row) => row.issue).length;
  const money = (n: number) =>
    new Intl.NumberFormat(undefined, { style: "currency", currency: data.currency }).format(n);
  function set(patch: Partial<Proposal>) {
    mark(true);
    edit({ ...data, ...patch });
    fail("");
  }
  const low = +data.hours + data.options.reduce((total, o) => total + (o.enabled ? +o.low : 0), 0);
  const high = +data.hours + data.options.reduce((total, o) => total + (o.enabled ? +o.high : 0), 0);
  const validRange = data.options.every(
    (o) => !o.enabled || (o.low !== "" && o.high !== "" && +o.high >= +o.low),
  );
  const validSplit =
    data.split.reduce((a, b) => a + b, 0) === 100 &&
    data.split.every((n) => Number.isInteger(n) && n >= 0);
  const dates = !!data.issued && !!data.validUntil && data.issued <= data.validUntil;
  const valid = validSplit && dates;
  const [end, choose] = useState<"low" | "high">("low");
  const estimate = (end === "high" ? high : low) * Number(data.rate);
  const [discard, setDiscard] = useState(false);
  function back() {
    if (busy) return;
    if (dirty) setDiscard(true);
    else close();
  }
  useEffect(() => {
    function warn(e: BeforeUnloadEvent) {
      if (dirty) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  async function save(print = false) {
    if (!valid || !validRange || busy) return;
    wait(print ? "print" : "save");
    fail("");
    try {
      const result = await api.proposal(project.id, project.version, data);
      mark(false);
      if (print) window.print();
      saved(result);
      notify("Proposal saved.");
    } catch (err) {
      fail(describe(err));
    } finally {
      wait(null);
    }
  }
  const number = (label: string, v: string, onChange: (n: string) => void) => (
    <label>
      {label}
      <input
        inputMode="decimal"
        value={v}
        onChange={(e) => {
          if (/^\d{0,10}(?:\.\d{0,2})?$/.test(e.target.value)) onChange(e.target.value);
        }}
      />
    </label>
  );
  if (receipt)
    return (
      <div className="proposal-page">
        <div className="proposal-actions">
          <button className="text-btn" onClick={() => view(null)}>
            <ArrowLeft size={15} />
            Back to proposal
          </button>
          <button className="pill small primary" onClick={() => window.print()}>
            <Printer size={15} />
            Print receipt
          </button>
        </div>
        <Statement scope={receipt.scope} receipt={receipt} />
      </div>
    );
  return (
    <div className="proposal-page">
      {discard && (
        <Modal
          icon={FileWarning}
          destructive
          title="Discard proposal changes?"
          close={() => setDiscard(false)}
        >
          <p>Changes since your last save will be lost.</p>
          <div className="actions justify-end mt-6">
            <button type="button" className="text-btn" onClick={() => setDiscard(false)}>
              Keep editing
            </button>
            <button type="button" className="pill small primary" onClick={close}>
              Discard changes
            </button>
          </div>
        </Modal>
      )}
      <div className="proposal-actions">
        <Breadcrumbs project={project.title} onProject={back} section="Proposal" />
        <div className="actions">
          <button className="text-btn" disabled={busy} onClick={back}>
            <ArrowLeft size={15} />
            Back
          </button>
          <button
            aria-busy={pending === "save"}
            disabled={!valid || busy || !validRange}
            className="pill small"
            onClick={() => save()}
          >
            {pending === "save" ? (
              <Pending label="Saving" />
            ) : (
              <>
                <Save size={15} /> Save
              </>
            )}
          </button>
          <button
            disabled={!valid || busy || !validRange}
            className="pill small primary"
            aria-busy={pending === "print"}
            onClick={() => save(true)}
          >
            {pending === "print" ? (
              <Pending label="Preparing PDF" />
            ) : (
              <>
                <Printer size={15} /> Print / Save PDF
              </>
            )}
          </button>
        </div>
      </div>
      {error && (
        <p role="alert" className="notice">
          {error}
        </p>
      )}
      <div className="proposal-grid">
        <section className="proposal-fields form-stack" inert={busy}>
          <div>
            <h2>Prepare a proposal</h2>
            <p>
              Only the paper preview is printed. Check the terms before sending.
              {unresolved > 0 ? " " + unresolved + " details still need your attention." : ""}
            </p>
          </div>
          <ApprovalLink
            project={project}
            dirty={dirty}
            disabled={busy}
            approved={!!approved}
            view={view}
            refresh={saved}
          />
          <label>
            Prepared by
            <input
              maxLength={160}
              value={data.provider}
              onChange={(e) => set({ provider: e.target.value })}
            />
          </label>
          <div className="price-row">
            <label>
              Issue date
              <input
                type="date"
                value={data.issued ?? ""}
                onChange={(e) => set({ issued: e.target.value })}
              />
            </label>
            <label>
              Valid until
              <input
                type="date"
                min={data.issued}
                value={data.validUntil ?? ""}
                onChange={(e) => set({ validUntil: e.target.value })}
              />
            </label>
          </div>
          {!dates ? (
            <p role="alert">Enter both dates, with the issue date first.</p>
          ) : (
            <button
              type="button"
              className="text-btn"
              onClick={() => calendar(project.title, data.validUntil!)}
            >
              Add expiry to calendar
            </button>
          )}
          {(["timing", "assumptions", "approval"] as const).map((k, i) => (
            <label key={k}>
              {["Timeline", "Assumptions and responsibilities", "Approval criteria"][i]}
              <textarea
                maxLength={k === "assumptions" ? 5000 : 3000}
                rows={3}
                value={data[k]}
                onChange={(e) => set({ [k]: e.target.value })}
              />
            </label>
          ))}
          <label>
            Changes to scope
            <textarea
              rows={3}
              maxLength={2000}
              value={data.changes ?? ""}
              onChange={(e) => set({ changes: e.target.value })}
            />
          </label>
          <div className="price-row">
            <label>
              Currency
              <select value={data.currency} onChange={(e) => set({ currency: e.target.value })}>
                {["INR", "USD", "EUR", "GBP"].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            {number("Your quote", data.amount, (amount) => set({ amount }))}
          </div>
          <details className="estimate">
            <summary>Estimate extra work</summary>
            <p>
              Enter your own hours and rate. Toggle options to see what changes. These estimates stay
              private. Enabling a paid option from the review includes it in the proposal. Check the fee
              before saving.
            </p>
            <div className="price-row">
              {number("Hourly rate", data.rate, (rate) => set({ rate }))}
              {number("Base hours", data.hours, (hours) => set({ hours }))}
            </div>
            {data.options.map((o, i) => {
              const change = (fields: Partial<typeof o>) =>
                set({
                  options: data.options.map((row, index) => (index === i ? { ...row, ...fields } : row)),
                });
              return (
                <div className="what-if" key={i}>
                  <div className="flex gap-2 items-center">
                    <input
                      aria-label={"Include option " + (i + 1)}
                      type="checkbox"
                      checked={o.enabled}
                      onChange={(e) => change({ enabled: e.target.checked })}
                    />
                    <input
                      aria-label={"Option " + (i + 1)}
                      readOnly={!!o.findingId}
                      maxLength={160}
                      placeholder="Describe the extra work"
                      value={o.label}
                      onChange={(e) => change({ label: e.target.value })}
                    />
                    {!o.findingId && (
                      <button
                        aria-label={"Remove option " + (i + 1)}
                        onClick={() => set({ options: data.options.filter((_, n) => i !== n) })}
                      >
                        <X size={17} />
                      </button>
                    )}
                  </div>
                  {o.findingId && (
                    <p>Linked to the review. Change the scope decision there to remove it.</p>
                  )}
                  <div className="price-row">
                    {number("Minimum hours", o.low, (low) => change({ low }))}
                    {number("Maximum hours", o.high, (high) => change({ high }))}
                  </div>
                </div>
              );
            })}
            <button
              className="text-btn"
              disabled={data.options.length >= 12}
              onClick={() =>
                set({ options: [...data.options, { label: "", enabled: true, low: "", high: "" }] })
              }
            >
              <Plus size={15} />
              Add an option
            </button>
            {validRange ? (
              <p>
                {low}–{high} hours{" "}
                {data.rate &&
                  " · " + money(low * Number(data.rate)) + " – " + money(high * Number(data.rate))}
              </p>
            ) : (
              <p>Enter both estimates with the higher number last.</p>
            )}
            {validRange && +data.rate > 0 && high > 0 && (
              <div className="actions apply-quote">
                {low !== high && (
                  <select
                    aria-label="Estimate to use"
                    value={end}
                    onChange={(e) => choose(e.target.value === "high" ? "high" : "low")}
                  >
                    <option value="low">Low · {money(low * +data.rate)}</option>
                    <option value="high">High · {money(high * +data.rate)}</option>
                  </select>
                )}
                <button
                  type="button"
                  className="pill small"
                  disabled={!(estimate > 0 && estimate < 1e10)}
                  onClick={() => set({ amount: estimate.toFixed(2) })}
                >
                  Apply estimate to quote
                </button>
              </div>
            )}
          </details>
          <h3>Payment split</h3>
          {stages.map((stage, i) => (
            <label key={i}>
              {stage} (%)
              <input
                type="number"
                min="0"
                max="100"
                value={data.split[i]}
                onChange={(e) =>
                  set({
                    split: data.split.map((v, index) => (i === index ? Number(e.target.value) : v)),
                  })
                }
              />
            </label>
          ))}
          {!validSplit && <p role="alert">The three percentages must add up to 100.</p>}
        </section>
        <Statement scope={scope} receipt={approved} />
      </div>
    </div>
  );
}
