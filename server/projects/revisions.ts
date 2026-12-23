import { randomUUID } from "node:crypto";
import type { Analysis } from "../../lib/projects";
import { questions, type Entry } from "../../lib/draft";
import { score, type Change, type Revision } from "../../lib/progress";
import { span, unknownValue, type Finding } from "../../lib/model";
import { scan } from "../reviews/scan";
import { HttpError } from "../core/http";
import { stats } from "../reviews/service";

export type Answer = { key: string; text: string; answer: string };
type Base = { message: string; review: Analysis | null; history?: Revision[] };
const key = () => randomUUID();
function label(row: Finding) {
  return row.excluded ? "Left out" : row.issue ? row.status : row.value;
}
export function revision(
  type: Revision["type"],
  text: string,
  changes: Change[],
  before: Finding[],
  after: Finding[],
): Revision {
  return {
    id: key(),
    date: new Date().toISOString(),
    type,
    text,
    changes,
    before: score(before),
    after: score(after),
  };
}
// Rebuild only the evidence that changed. Keep edits and checked tasks on stable row IDs.
export function advance(project: Base, input: string | Answer[]) {
  const previous = project.review;
  if (!previous) throw new HttpError(409, "Review the request first.");
  const client = typeof input !== "string";
  const text =
    typeof input === "string" ? input : input.map((q) => q.text + "\n" + q.answer).join("\n\n");
  const prefix = project.message + (previous.thread || "") + "\n\n";
  const source = prefix + text;
  if (source.length > 120000 || (project.history?.length || 0) >= 100)
    throw new HttpError(
      400,
      "This project has reached its reply limit. Start a new project to continue.",
    );
  let rows = previous.original.slice();
  const changes: Change[] = [];
  const answered = new Set<string>();
  const replace = (old: Finding | undefined, row: Finding, kind: Change["kind"]) => {
    changes.push({
      kind,
      label: row.name,
      before: old ? label(old) : undefined,
      after: row.proposal || (row.issue ? row.issue.prompt : row.value),
    });
    if (old) rows[rows.indexOf(old)] = { ...row, id: old.id };
    else rows.push({ ...row, id: key() });
  };
  if (typeof input !== "string") {
    let offset = prefix.length;
    for (const { key: question, text: prompt, answer } of input) {
      const quote = span(source, offset + prompt.length + 1, answer);
      offset = quote.end + 2;
      const targets = rows.filter((r) => r.issue?.key === question);
      if (
        /^(?:not sure|unsure|maybe|tbd|i don['’]t know|will confirm|to be confirmed|decide later|not decided)\b/i.test(
          answer,
        ) ||
        /^(?:pata nahi|abhi nahi pata|baad mein|malum nahi|पता नहीं|माहित नाही|தெரியவில்லை|తెలియదు|জানি না|निश्चित नहीं|अभी तय नहीं)/i.test(
          answer,
        )
      ) {
        changes.push({ kind: "Still open", label: prompt, after: answer });
        continue;
      }
      answered.add(question);
      if (!targets.length) {
        replace(
          undefined,
          {
            field: "Content",
            name: prompt,
            answered: true,
            quotes: [quote],
            value: answer,
            status: "Confirmed",
            id: "",
          },
          "Resolved",
        );
      }
      for (const row of targets) {
        const choice =
          !!row.proposal || /included at launch|should we include|left out/i.test(row.issue!.prompt);
        const excluded =
          choice &&
          /^(?:no\b|leave (?:it )?out|exclude|do not|don.t include|nahi[n]?\b|nhi\b|nako\b|vendam\b|vaddu\b|नहीं|नको|नाही|வேண்டாம்|వద్దు|না(?:\s|$))/i.test(
            answer,
          );
        const include =
          choice &&
          !excluded &&
          /^(?:yes\b|include|add\b|haa?n?\b|venum\b|kavali\b|pahije\b|हाँ|हां|होय|ஆம்|అవును|হ্যাঁ)/i.test(
            answer,
          );
        const work = row.proposal || "Include " + row.name;
        replace(
          row,
          {
            id: row.id,
            field: row.field,
            name: row.name,
            answered: true,
            quotes: [quote],
            status: "Confirmed",
            value: excluded ? "Leave out " + row.name : include ? work : answer,
            task: include,
            excluded,
          },
          "Resolved",
        );
      }
    }
  } else {
    const incoming = scan(text).filter((r) => r.status !== "Missing");
    for (const next of incoming) {
      const row = {
        ...next,
        quotes: next.quotes.map((q) => span(source, prefix.length + q.start, q.text)),
      };
      const old =
        rows.find((r) => r.field === row.field && r.name === row.name) ||
        rows.find(
          (r) =>
            (r.answered && r.name === "Deadline" && row.name === "Timing") ||
            (r.issue &&
              ((r.issue.key === "date" && row.field === "Timeline" && !row.issue) ||
                (r.issue.key === "constraints" && row.name === "Budget") ||
                (r.issue.key === "owner" && row.field === "Content" && !row.issue) ||
                (r.issue.key === "style" && row.name === "Design reference") ||
                (r.issue.key === "scope" && row.name === "Pages") ||
                (r.issue.key === "what" && row.field === "Deliverables" && row.task))),
        );
      if (
        old &&
        old.value === row.value &&
        !!old.excluded === !!row.excluded &&
        old.status === row.status
      )
        continue;
      const opposing =
        old &&
        !old.issue &&
        !row.issue &&
        (!!old.excluded !== !!row.excluded ||
          ((["Timeline", "Content"].includes(row.field) ||
            ["Budget", "Page count"].includes(row.name)) &&
            old.value.toLowerCase() !== row.value.toLowerCase()));
      if (opposing && old) {
        replace(
          old,
          {
            ...row,
            task: false,
            excluded: false,
            proposal: row.task ? row.value : old.task ? old.value : undefined,
            status: "Unclear",
            value: unknownValue,
            quotes: [...old.quotes, ...row.quotes],
            issue: {
              key: "conflict-" + old.id,
              priority: 0,
              reason: "This changes an earlier decision.",
              prompt:
                old.task || row.task
                  ? "Should we include " + row.name + " or leave it out?"
                  : "Which " +
                    row.name.toLowerCase() +
                    " should I use, “" +
                    old.value +
                    "” or “" +
                    row.value +
                    "”?",
            },
          },
          "Conflict",
        );
      } else if (row.issue) {
        if (!old || old.issue) replace(old, row, row.issue.priority === 0 ? "Conflict" : "Still open");
      } else if (row.task && !old) {
        replace(
          undefined,
          {
            ...row,
            task: false,
            status: "Unclear",
            value: unknownValue,
            proposal: row.value,
            risk: "Added work",
            issue: {
              key: "extra-" + key(),
              priority: 1,
              reason: "This was not in the earlier request.",
              prompt: "Should we include “" + row.value + "” for a revised price?",
            },
          },
          "Added work",
        );
      } else if (!old || old.issue || !old.task) replace(old, row, old?.issue ? "Resolved" : "Updated");
    }
  }
  if (rows.length > 480)
    throw new HttpError(400, "This review has too many details. Split the work into smaller projects.");
  const entries = previous.editor.rows;
  const editorRows: Entry[] = entries.filter((r) => r.added);
  for (const row of rows) {
    const past = entries.find((e) => e.id === row.id);
    const unchanged = previous.original.includes(row);
    editorRows.push(
      unchanged && past
        ? past
        : { ...row, ...(past?.edited !== undefined ? { edited: past.edited } : {}) },
    );
  }
  const fresh = questions(rows);
  const list = previous.editor.list
    .filter((q) => !answered.has(q.key) && (q.added || fresh.some((f) => f.key === q.key)))
    .map((q) => {
      const base = fresh.find((f) => f.key === q.key);
      return base ? { ...q, ...base, selected: q.selected } : q;
    });
  for (const q of fresh) if (!list.some((existing) => existing.key === q.key)) list.push(q);
  const review: Analysis = {
    ...previous,
    thread: source.slice(project.message.length),
    original: rows,
    editor: { ...previous.editor, rows: editorRows, list },
  };
  const entry = revision(
    client ? "Client answers" : "Pasted reply",
    text,
    changes,
    previous.original,
    rows,
  );
  return { review, history: [...(project.history || []), entry], ...stats(review) };
}
