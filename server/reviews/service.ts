import { activeTask, questions } from "../../lib/draft";
import { readiness } from "../../lib/model";
import type { AiCheck, Analysis, ProjectInput, ProjectStats } from "../../lib/projects";
import { env } from "../core/config";
import { HttpError } from "../core/http";
import { scan } from "./scan";
import { extract, requestBody } from "./provider";
import { sourceHash } from "../core/hash";

function requireKey() {
  if (!env.GROQ_API_KEY)
    throw new HttpError(503, "The AI check is unavailable. Choose Standard to continue.");
  return env.GROQ_API_KEY;
}

async function checkSource(source: string, key: string): Promise<AiCheck> {
  try {
    const items = await extract(source, key);
    return { checkedAt: new Date().toISOString(), sourceHash: sourceHash(source), items };
  } catch {
    throw new HttpError(
      503,
      "The AI check couldn’t finish. Your saved work is unchanged. Try again shortly.",
    );
  }
}

// A workspace check is advisory. Keep the existing review and all user edits intact.
export async function checkProject(message: string, review: Analysis | null): Promise<Analysis> {
  if (!review) throw new HttpError(409, "Review this request before running an AI check.");
  const aiCheck = await checkSource(message + (review.thread ?? ""), requireKey());
  return { ...review, mode: "AI assisted", aiCheck };
}

export async function analyze(input: ProjectInput): Promise<Analysis | null> {
  if (input.mode === "draft") return null;
  let mode: Analysis["mode"] = "Standard";
  let aiCheck: AiCheck | undefined;
  let original = scan(input.message);
  if (input.mode === "ai") {
    requestBody.parse({ message: input.message, consent: input.consent });
    const key = requireKey();
    try {
      aiCheck = await checkSource(input.message, key);
      original = scan(input.message, aiCheck.items);
      mode = "AI assisted";
    } catch {
      mode = "Partial";
    }
  }
  return {
    mode,
    ...(aiCheck && { aiCheck }),
    original,
    editor: { rows: original, list: questions(original), tone: "Chat", format: "Plain text" },
  };
}

export function stats(review: Analysis | null): ProjectStats {
  if (!review) return { state: "Draft", open: 0, tasks: 0, done: 0 };
  const tasks = review.editor.rows.filter(activeTask);
  const assessment = readiness(review.original, review.mode === "Partial");
  return {
    state: assessment.label,
    open: assessment.open.length,
    tasks: tasks.length,
    done: tasks.filter((r) => r.checked).length,
  };
}
