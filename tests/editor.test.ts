import { describe, test, expect } from "vitest";
import { editorChanges, type ProjectInput } from "../lib/projects";
import { analyze, stats } from "../server/reviews/service";
import { applyEdits } from "../server/projects/editor";
import { editorSchema, requestSchema } from "../server/projects/schemas";

const input: ProjectInput = {
  title: "Project",
  client: "",
  message: "Build a website. No login. Login required.",
  mode: "standard",
};

describe("saved review integrity", () => {
  test("a draft preserves whitespace without generating work", async () => {
    const request = requestSchema.parse({ ...input, mode: "draft", message: "  " });
    expect(request.message).toBe("  ");
    expect(await analyze(request)).toBeNull();
    expect(stats(null).state).toBe("Draft");
  });

  test("untrusted edits cannot create evidence or overwrite a blocker", async () => {
    const review = (await analyze(input))!;
    const data = { version: 1, ...editorChanges(review.editor) };
    expect(() =>
      editorSchema.parse({ ...data, rows: [{ ...data.rows[0], status: "Confirmed" }] }),
    ).toThrow();
    expect(() => applyEdits(review.original, { ...data, rows: data.rows.slice(1) })).toThrow();
    expect(() => applyEdits(review.original, { ...data, list: [] })).toThrow();
    expect(() => applyEdits(review.original, { ...data, rows: [...data.rows, data.rows[0]] })).toThrow();
    const patched = editorSchema.parse(data);
    const conflict = review.original.find((item) => item.issue?.priority === 0)!;
    patched.rows.find((item) => item.id === conflict.id)!.edited = "Add login";
    patched.list[0].selected = false;
    review.editor = applyEdits(review.original, patched);
    expect(stats(review).state).toBe("Not ready to quote");
    expect(stats(review).tasks).toBe(1);
    expect(review.original.find((r) => r.id === conflict.id)?.quotes).toHaveLength(2);
  });

  test("custom tasks can be round-tripped but retain their manual label", async () => {
    const review = (await analyze(input))!;
    const data = editorSchema.parse({ version: 1, ...editorChanges(review.editor) });
    data.rows.push({
      id: "manual-1",
      custom: { field: "Features", value: "Sync calendar", task: true },
      checked: true,
    });
    review.editor = applyEdits(review.original, data);
    expect(review.editor.rows.at(-1)).toMatchObject({ added: true, checked: true, quotes: [] });
    expect(stats(review)).toMatchObject({ tasks: 2, done: 1 });
  });
});
