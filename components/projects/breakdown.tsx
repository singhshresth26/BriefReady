"use client";

import { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Info,
  ListFilter,
  MessageSquare,
  MessageCircleQuestion,
  MinusCircle,
  Quote,
} from "lucide-react";
import { readiness, type Finding } from "@/lib/model";
import { groups, groupOf, score } from "@/lib/progress";
import { Insights, Risk } from "../insights";
import { Citations, type Locate } from "../source";
import Modal from "../modal";

type Props = {
  rows: Finding[];
  source: string;
  previous?: number;
  partial: boolean;
  filter: string;
  setFilter: (next: string) => void;
  actions?: (row: Finding) => React.ReactNode;
  locate: Locate;
  reply: () => void;
  brief: () => void;
};

function Score({
  rows,
  source,
  previous,
  sparse,
}: Pick<Props, "rows" | "source" | "previous"> & { sparse: boolean }) {
  const [details, show] = useState(false);
  const percent = score(rows);
  return (
    <>
      <button
        className={"quote-score" + (sparse ? " no-score" : "")}
        onClick={() => show(true)}
        aria-label={"Quote readiness " + percent + "%. Show details"}
        title="How ready is this project for a quote?"
      >
        {sparse ? (
          <MessageCircleQuestion size={28} strokeWidth={1.6} />
        ) : (
          <>
            <svg className="score-dial" viewBox="0 0 64 64" aria-hidden="true">
              <circle cx="32" cy="32" r="28" />
              <circle
                cx="32"
                cy="32"
                r="28"
                pathLength="100"
                strokeDasharray="100"
                strokeDashoffset={100 - percent}
              />
            </svg>
            <span>{percent}%</span>
          </>
        )}
        <Info size={14} className="score-info" />
      </button>
      {details && (
        <Modal icon={Info} title="Quote readiness" close={() => show(false)}>
          <Insights rows={rows} source={source} previous={previous} />
          <p className="mt-5">
            The score reflects details in your client’s messages and answers. Editing the brief or
            skipping a question leaves the score unchanged.
          </p>
        </Modal>
      )}
    </>
  );
}

function NextStep({ rows, source, previous, partial, reply, brief }: Props) {
  const { blockers, open } = readiness(rows, partial);
  const ready = !open.length && !partial;
  const count = blockers || open.length;
  const title = ready
    ? "Ready to prepare a quote"
    : !count
      ? "Check the brief before quoting"
      : count +
        (count === 1 ? " question" : " questions") +
        (blockers ? " before you quote" : " to follow up on");
  const description = ready
    ? "Check the agreed work, then prepare your proposal."
    : !count
      ? "The extra check didn’t finish. Review the details with your client."
      : open.some((q) => q.priority === 0)
        ? "Check the conflicting instructions with your client first."
        : blockers
          ? "Choose what to ask, then copy a reply or share a link."
          : "These details can help you plan the work.";
  return (
    <section className={"next-step" + (ready ? " ready" : "")} aria-label="Next step">
      <Score rows={rows} source={source} previous={previous} sparse={false} />
      <div className="next-copy">
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
      <button className="pill small primary" onClick={count ? reply : brief}>
        {count ? "Prepare reply" : "Review brief"}
        <ArrowRight size={16} />
      </button>
    </section>
  );
}

function Detail({ row, locate, actions }: Pick<Props, "locate" | "actions"> & { row: Finding }) {
  const group = groupOf(row);
  return (
    <article key={row.id} className="finding" id={row.id} tabIndex={-1} data-group={group}>
      <header>
        <h3>{row.name}</h3>
        {(row.issue || row.answered) && (
          <span className="detail-state">
            {row.answered && "Client answer · "}
            {group === "Conflicts" ? "Conflict" : group}
          </span>
        )}
      </header>
      <p>{row.issue?.prompt ?? row.value}</p>
      <Citations row={row} locate={locate} />
      {row.risk === "Added work" && row.issue && row.proposal && actions?.(row)}
      {row.decision && (
        <details className="decision-change">
          <summary className="decision-note">
            {row.decision === "accepted"
              ? "Included in scope"
              : row.decision === "option"
                ? "Paid option · Set hours in Proposal"
                : "Out of scope"}
            {" · Change"}
          </summary>
          {row.decision === "option" && <p>Changing this decision removes the linked estimate.</p>}
          {actions?.(row)}
        </details>
      )}
      {row.issue && (
        <details className="reason-note" data-risk={!!row.risk}>
          <summary>
            <ChevronDown size={13} />
            {row.risk ?? "Why it matters"}
          </summary>
          <div>
            {!row.risk && row.issue.priority !== 0 && <Risk row={row} />} {row.issue.reason}
          </div>
        </details>
      )}
    </article>
  );
}

// A single question can resolve more than one blank in the brief.
// Keep both fields editable in Brief, and ask the shared question once here.
function combineMissing(rows: Finding[]) {
  const first = new Map<string, Finding>();
  return rows.flatMap((row) => {
    if (row.status !== "Missing" || !row.issue || row.quotes.length) return [row];
    const prior = first.get(row.issue.key);
    if (prior) {
      prior.name += " & " + row.name.toLowerCase();
      return [];
    }
    const copy = { ...row };
    first.set(row.issue.key, copy);
    return [copy];
  });
}

export default function Breakdown(props: Props) {
  const { rows, source, previous, filter, setFilter, locate, reply } = props;
  const only = rows.length === 1 ? rows[0] : undefined;
  if (only?.issue?.key === "what" && filter === "All") {
    return (
      <section className="next-step sparse-request" aria-label="Next step">
        <Score rows={rows} source={source} previous={previous} sparse />
        <div className="next-copy">
          <h2>Clarify the request</h2>
          <p>
            The message doesn’t say what to make. Edit it if you have more context, or ask your client
            directly.
          </p>
        </div>
        <article className="finding suggested-question" tabIndex={-1} id={only.id}>
          <h3>
            <Quote size={15} />
            Suggested question
          </h3>
          <p>{only.issue.prompt}</p>
        </article>
        <button className="pill primary" onClick={reply}>
          Prepare reply <ArrowRight size={17} />
        </button>
      </section>
    );
  }
  const details = combineMissing(rows);
  const available = groups.filter((group) => details.some((row) => groupOf(row) === group));
  const visible = details.filter((row) => filter === "All" || groupOf(row) === filter);
  const sections = [
    {
      label: "Ask before pricing",
      icon: CircleHelp,
      items: visible
        .filter((r) => r.issue && r.issue.priority < 5)
        .sort((a, b) => a.issue!.priority - b.issue!.priority),
    },
    {
      label: "Other questions",
      icon: MessageSquare,
      items: visible.filter((r) => r.issue && r.issue.priority >= 5),
    },
    {
      label: "Confirmed details",
      icon: CheckCircle2,
      items: visible.filter((r) => groupOf(r) === "Confirmed"),
    },
    { label: "Out of scope", icon: MinusCircle, items: visible.filter((r) => r.excluded) },
  ].filter((section) => section.items.length);
  const filters = (available.length > 1 || filter !== "All") && (
    <label className="detail-filter">
      <ListFilter size={14} />
      <select aria-label="Filter details" value={filter} onChange={(e) => setFilter(e.target.value)}>
        <option value="All">All details</option>
        {groups
          .filter((group) => available.includes(group) || filter === group)
          .map((group) => (
            <option key={group} value={group}>
              {group} ({details.filter((r) => groupOf(r) === group).length})
            </option>
          ))}
      </select>
      <ChevronDown size={14} />
    </label>
  );
  return (
    <>
      <NextStep {...props} />
      {sections.map(({ label, items, icon: Icon }, index) => (
        <section className="review-section" key={label}>
          <header>
            <h2>
              <Icon size={18} />
              {label}
            </h2>
            {index === 0 && filters}
          </header>
          <div className="detail-list">
            {items.map((row) => (
              <Detail key={row.id} row={row} locate={locate} actions={props.actions} />
            ))}
          </div>
        </section>
      ))}
      {!sections.length && (
        <div className="no-details">
          <p>No {filter.toLowerCase()} found.</p>
          <button className="text-btn" onClick={() => setFilter("All")}>
            Show all details
          </button>
        </div>
      )}
    </>
  );
}
