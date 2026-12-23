export const fields = [
  "Deliverables",
  "Features",
  "Content",
  "Timeline",
  "Constraints",
  "Approval",
  "Style",
] as const;
export type Field = (typeof fields)[number];
export function fieldLabel(field: Field) {
  if (field === "Deliverables") return "What to make";
  if (field === "Constraints") return "Budget and limits";
  return field;
}
export type Span = { start: number; end: number; text: string };
export type Issue = { key: string; prompt: string; priority: number; reason: string };
export type Finding = {
  id: string;
  field: Field;
  name: string;
  status: "Confirmed" | "Unclear" | "Missing";
  quotes: Span[];
  value: string;
  task?: boolean;
  excluded?: boolean;
  risk?: string;
  proposal?: string;
  decision?: "accepted" | "excluded" | "option";
  answered?: boolean;
  issue?: Issue;
};
export type Suggestion = {
  field: Field;
  quote: string;
  status: "Confirmed" | "Unclear";
  question?: string;
};
export const limit = 10_000;
export const unknownValue = "To be confirmed";

export function validate(text: string) {
  if (!text.trim()) return "Paste a client message to start.";
  if (text.length > limit)
    return (
      "The limit is 10,000 characters. Remove " +
      (text.length - limit).toLocaleString("en-US") +
      " to continue."
    );
  return "";
}

export function span(source: string, start: number, text: string): Span {
  const end = start + text.length;
  if (start < 0 || !text.trim() || source.slice(start, end) !== text)
    throw new Error("Invalid citation");
  return { text, start, end };
}

export function issues(findings: Finding[]) {
  const unique = new Map<string, Issue>();
  for (const { issue } of findings) if (issue && !unique.has(issue.key)) unique.set(issue.key, issue);
  return [...unique.values()].sort((a, b) => a.priority - b.priority);
}

export function readiness(findings: Finding[], partial: boolean) {
  const open = issues(findings);
  const blockers = open.filter((i) => i.priority < 5).length;
  const label = blockers
    ? "Not ready to quote"
    : partial || open.length
      ? "Needs clarification"
      : "Ready to scope";
  return { label, blockers, open };
}
