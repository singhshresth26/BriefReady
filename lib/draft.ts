import { type Finding, issues, type Issue, unknownValue, fields, fieldLabel } from "./model";
import { questionText, replyParts, type ReplyLanguage } from "./reply-language";

export type Entry = Finding & {
  edited?: string;
  deleted?: boolean;
  added?: boolean;
  checked?: boolean;
  skipTask?: boolean;
};
export type Question = Issue & { selected: boolean; edited?: string; added?: boolean };
export type Tone = "Chat" | "Email" | "Firm boundary";
export type Format = "Plain text" | "Markdown";

export function questions(rows: Finding[]): Question[] {
  return issues(rows).map((q, i) => ({ ...q, selected: i < 5 }));
}
export function value(row: Entry) {
  return row.edited?.trim() || (row.edited === undefined ? row.value : unknownValue);
}
export function userEdit(row: Entry) {
  return row.added || row.edited !== undefined;
}
export function activeTask(row: Entry) {
  return !!(row.task && !row.deleted && !row.skipTask && value(row) !== unknownValue);
}
export function resetRow(row: Entry): Entry {
  const { edited, deleted, checked, skipTask, ...original } = row;
  return original;
}
export function resetTasks(rows: Entry[]) {
  return rows.filter((r) => !(r.task && r.added)).map((r) => (r.task ? resetRow(r) : r));
}

function heading(text: string, md: boolean) {
  return (md ? "## " : "") + text;
}
function annotation(row: Entry) {
  const labels = [];
  if (row.excluded) labels.push("Excluded");
  if (userEdit(row)) labels.push("Edited by you");
  if (row.issue) labels.push(row.issue.priority === 0 ? "Conflict" : row.status);
  return labels.length ? " [" + labels.join(" · ") + "]" : "";
}
export function briefText(rows: Entry[], format: Format) {
  const md = format === "Markdown";
  const parts = [heading("Project brief", md)];
  for (const field of fields) {
    const items = rows.filter((r) => !r.deleted && r.field === field);
    if (!items.length) continue;
    parts.push(
      (md ? "### " : "") +
        fieldLabel(field) +
        "\n" +
        items
          .map((r) => {
            const label = md ? "**" + r.name + "**" : r.name;
            const quotes =
              !userEdit(r) && r.quotes.length
                ? "\n  Source — " + r.quotes.map((q) => "“" + q.text + "”").join(" / ")
                : "";
            return "- " + label + " — " + value(r) + annotation(r) + quotes;
          })
          .join("\n"),
    );
  }
  return parts.join("\n\n");
}
export function checklistText(rows: Entry[], format: Format) {
  const md = format === "Markdown";
  const parts = [heading("Project checklist", md)];
  const tasks = rows.filter(activeTask);
  for (const manual of [false, true]) {
    const items = tasks.filter((r) => !!userEdit(r) === manual);
    if (items.length)
      parts.push(
        (md ? "### " : "") +
          (manual ? "Edited by you" : "Confirmed work") +
          "\n" +
          items
            .map((r) => (md ? "- " : "") + (r.checked ? "[x] " : "[ ] ") + value(r) + annotation(r))
            .join("\n"),
      );
  }
  const exclusions = rows.filter((r) => r.excluded && !r.deleted);
  if (exclusions.length)
    parts.push(
      (md ? "### " : "") +
        "Exclusions\n" +
        exclusions.map((r) => "- " + value(r) + annotation(r)).join("\n"),
    );
  return parts.join("\n\n");
}
export function replyText(
  list: Question[],
  tone: Tone,
  format: Format,
  language: ReplyLanguage = "English",
) {
  const email = tone === "Email";
  const parts = replyParts(language, tone);
  const subject = "Subject — " + (parts?.subject ?? "Project details and next steps");
  const intro =
    parts?.intro ??
    (tone === "Firm boundary"
      ? "Thanks for the update. I’ll keep the agreed work on track. Before adding anything new, let’s confirm the extra work, cost and timing in writing."
      : email
        ? "Hello,\n\nThank you for sharing your plans. Could you confirm a few details before I prepare an estimate?"
        : "Thanks for getting in touch! Could you help me with a few details so I can estimate the work?");
  const prompts = list
    .filter((q) => q.selected)
    .map((q) => questionText(q, language).trim())
    .filter(Boolean);
  if (!prompts.length) return "";
  return (
    (email ? (format === "Markdown" ? "**" + subject + "**" : subject) + "\n\n" : "") +
    intro +
    "\n\n" +
    prompts.map((text, i) => i + 1 + ". " + text).join("\n") +
    (email ? "\n\n" + (parts?.thanks ?? "Thank you for your time.\n\nBest regards") : "")
  );
}
