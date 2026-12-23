import type { Finding } from "./model";
export type Change = {
  kind: "Resolved" | "Added work" | "Conflict" | "Updated" | "Still open";
  label: string;
  before?: string;
  after: string;
};
export type Revision = {
  id: string;
  date: string;
  type: "Client answers" | "Pasted reply" | "Replaced request";
  text: string;
  previous?: string;
  changes: Change[];
  before: number;
  after: number;
};
export const groups = ["Confirmed", "Unclear", "Missing", "Conflicts", "Excluded"] as const;
export function groupOf(r: Finding) {
  return r.excluded ? "Excluded" : r.issue?.priority === 0 ? "Conflicts" : r.status;
}
export function score(rows: Finding[]) {
  const agreed = rows.filter((r) => r.status === "Confirmed").length;
  const total = rows.reduce(
    (n, r) => n + (r.issue?.priority === 0 ? 3 : r.issue && r.issue.priority < 5 ? 2 : 1),
    0,
  );
  return total === 0 ? 0 : Math.round((100 * agreed) / total);
}
export function risk(row: Finding) {
  if (!row.issue) return "";
  if (row.issue.priority === 0) return "Conflicting instructions";
  if (row.risk) return row.risk;
  if (row.field === "Content") return "Content delay";
  if (row.field === "Timeline") return "Deadline risk";
  if (row.field === "Approval" || row.field === "Style") return "Rework risk";
  if (row.field === "Constraints" || row.field === "Deliverables") return "Price may change";
  return "Extra work";
}
