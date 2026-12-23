import type { Proposal, ProjectInfo, Analysis } from "./projects";
import { activeTask, value } from "./draft";

type Base = ProjectInfo & { review: Analysis | null; proposal?: Proposal };
export const stages = ["Kickoff", "Review on staging", "Launch"];

export function initialProposal(project: Base, now = new Date()): Proposal {
  const detail = (field: string) =>
    project.review?.editor.rows
      .filter(
        (row) =>
          row.field === field &&
          !row.deleted &&
          !row.excluded &&
          row.status === "Confirmed" &&
          !row.risk &&
          !/unlimited (?:edits|changes|revisions)/i.test(value(row)),
      )
      .map(value)
      .join("\n") ?? "";
  const data: Proposal = {
    provider: "",
    currency: "INR",
    amount: "",
    rate: "",
    hours: "",
    options: [],
    split: [40, 40, 20],
    timing: detail("Timeline"),
    approval: detail("Approval"),
    assumptions: "",
    issued: now.toISOString().slice(0, 10),
    validUntil: new Date(now.getTime() + 14 * 86400000).toISOString().slice(0, 10),
    changes:
      "We’ll agree in writing on any additional work, fees and timeline changes before that work begins.",
    ...project.proposal,
  };
  // A later reply can turn an optional addition into a conflict. Keep the private
  // estimate, but stop counting it until the owner chooses to include it again.
  data.options = data.options.map((option) => {
    if (
      !option.findingId ||
      project.review?.editor.rows.some(
        (row) => row.id === option.findingId && row.decision === "option" && !row.deleted,
      )
    )
      return option;
    const { findingId, ...estimate } = option;
    return { ...estimate, enabled: false };
  });
  return data;
}

// The printable preview and public approval link use this same explicit allowlist.
export function scopeFor(project: Base, data: Proposal) {
  const rows = project.review?.editor.rows ?? [];
  const enabled = (id: string) => data.options.some((o) => o.findingId === id && o.enabled);
  return {
    title: project.title,
    client: project.client,
    provider: data.provider,
    issued: data.issued ?? "",
    validUntil: data.validUntil ?? "",
    changes: data.changes ?? "",
    work: rows
      .filter((r) => activeTask(r) || (!r.deleted && r.decision === "option" && enabled(r.id)))
      .map((r) => (r.decision === "option" ? (r.proposal ?? r.name) : value(r))),
    exclusions: rows
      .filter((r) => r.excluded && !r.deleted && !(r.decision === "option" && enabled(r.id)))
      .map(value),
    timing: data.timing,
    assumptions: data.assumptions,
    approval: data.approval,
    currency: data.currency,
    amount: data.amount,
    split: data.split,
  };
}
export type Scope = ReturnType<typeof scopeFor>;
export type Receipt = { scope: Scope; fingerprint: string; signer: string; signedAt: string };
export type PublicScope = { scope: Scope; fingerprint: string; receipt?: Receipt };
