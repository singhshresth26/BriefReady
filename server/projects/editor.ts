import type { Editor } from "../../lib/projects";
import { questions, type Entry, type Question } from "../../lib/draft";
import type { Finding } from "../../lib/model";
import { HttpError } from "../core/http";
import type { Edits } from "./schemas";

function invalid(): never {
  throw new HttpError(400, "The edit does not match this review.");
}

// Accept deltas only. Source spans, task eligibility and conflicts are server-owned.
export function applyEdits(original: Finding[], data: Edits): Editor {
  const source = new Map(original.map((r) => [r.id, r]));
  const prompts = new Map(questions(original).map((q) => [q.key, q]));
  const ids = new Set<string>();
  function unique(id: string) {
    if (ids.has(id)) invalid();
    ids.add(id);
  }
  const rows = data.rows.map(({ id, custom, ...changes }): Entry => {
    unique(id);
    if (custom) {
      if (!id.startsWith("manual-")) invalid();
      return {
        id,
        ...custom,
        ...changes,
        added: true,
        name: custom.task ? "Custom task" : "Note",
        quotes: [],
        status: "Missing",
      };
    }
    const base = source.get(id);
    if (!base || (!base.task && (changes.checked || changes.skipTask))) invalid();
    source.delete(id);
    return { ...base, ...changes };
  });
  const list = data.list.map(({ key, custom, ...changes }): Question => {
    unique(key);
    if (custom) {
      if (!key.startsWith("manual-")) invalid();
      return { key, prompt: custom, ...changes, priority: 7, reason: "Added by you", added: true };
    }
    const base = prompts.get(key);
    if (!base) invalid();
    prompts.delete(key);
    return { ...base, ...changes };
  });
  if (source.size || prompts.size) invalid();
  return { rows, list, tone: data.tone, format: data.format, language: data.language };
}
