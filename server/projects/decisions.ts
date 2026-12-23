import type { Analysis, ProjectInfo, Proposal } from "../../lib/projects";
import type { Finding } from "../../lib/model";
import { initialProposal } from "../../lib/proposal";
import { HttpError } from "../core/http";
import { stats } from "../reviews/service";
import { selectedQuestions } from "./sharing";

export function decide(
  project: ProjectInfo & { review: Analysis | null; proposal?: Proposal },
  id: string,
  decision: NonNullable<Finding["decision"]>,
) {
  const review = project.review;
  const old = review?.original.find((r) => r.id === id);
  const pending = old?.risk === "Added work" && old.issue;
  if (!review || !old?.proposal || (!pending && !old.decision) || decision === old.decision)
    throw new HttpError(409, "This item is no longer awaiting a decision.");
  const task = decision === "accepted";
  const row: Finding = {
    id,
    field: old.field,
    name: old.name,
    status: "Confirmed",
    quotes: old.quotes,
    decision,
    task,
    excluded: !task,
    value: task
      ? old.proposal
      : decision === "option"
        ? "Quoted separately · " + old.name
        : "Leave out " + old.name,
    proposal: old.proposal,
  };
  const original = review.original.map((r) => (r.id === id ? row : r));
  const rows = review.editor.rows.map((r) =>
    r.id === id ? { ...row, ...(r.edited !== undefined ? { edited: r.edited } : {}) } : r,
  );
  const list = review.editor.list.filter((q) => q.key !== old.issue?.key);
  const updated = { ...review, original, editor: { ...review.editor, rows, list } };
  let proposal = project.proposal;
  if (old.decision === "option" && proposal) {
    proposal = { ...proposal, options: proposal.options.filter((o) => o.findingId !== id) };
  }
  if (decision === "option") {
    proposal = initialProposal(project);
    if (proposal.options.length >= 12)
      throw new HttpError(400, "Remove an estimate option before adding another.");
    proposal.options = [
      ...proposal.options,
      { findingId: id, label: old.proposal.slice(0, 160), low: "", high: "", enabled: false },
    ];
  }
  const changed =
    JSON.stringify(selectedQuestions(review.editor.list)) !== JSON.stringify(selectedQuestions(list));
  return {
    review: updated,
    ...stats(updated),
    ...(proposal ? { proposal } : {}),
    ...(changed ? { share: null } : {}),
    approvalLink: null,
  };
}
