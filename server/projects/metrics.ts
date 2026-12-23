import type { Filter } from "mongodb";
import { score } from "../../lib/progress";
import type { ProjectRecord, Database } from "../core/database";
import type { ProjectFilter, ProjectList } from "../../lib/projects";

export function statusMatch(status: ProjectFilter): Filter<ProjectRecord> {
  switch (status) {
    case "Conflicts":
      return { "review.original.issue.priority": 0 };
    case "Needs clarification":
      return { state: { $in: ["Needs clarification", "Not ready to quote"] } };
    case "Ready to scope":
    case "Draft":
      return { state: status };
    default:
      return {};
  }
}

// Stream only fields needed by the calculation across the whole result, before pagination.
export async function metrics(
  db: Database,
  match: Filter<ProjectRecord>,
): Promise<NonNullable<ProjectList["metrics"]>> {
  const cursor = db.projects.find(match, {
    projection: {
      _id: 0,
      state: 1,
      "proposal.currency": 1,
      "proposal.amount": 1,
      "review.original.status": 1,
      "review.original.issue.priority": 1,
      "history.changes.kind": 1,
    },
  });
  let count = 0,
    ready = 0,
    conflicts = 0,
    additions = 0,
    sum = 0,
    reviewed = 0;
  const amounts: Record<string, number> = {};
  for await (const p of cursor) {
    count++;
    if (p.state === "Ready to scope") ready++;
    if (p.review) {
      if (p.review.original.some((r) => r.issue?.priority === 0)) conflicts++;
      sum += score(p.review.original);
      reviewed++;
    }
    for (const h of p.history ?? [])
      additions += h.changes.filter((c) => c.kind === "Added work").length;
    if (p.proposal?.amount) {
      const c = p.proposal.currency;
      amounts[c] = (amounts[c] ?? 0) + Math.round(Number(p.proposal.amount) * 100);
    }
  }
  return {
    count,
    ready,
    conflicts,
    additions,
    readiness: reviewed ? Math.round(sum / reviewed) : null,
    amounts: Object.fromEntries(
      Object.entries(amounts).map(([currency, cents]) => [currency, cents / 100]),
    ),
  };
}
