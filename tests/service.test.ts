import { afterEach, vi, expect, test } from "vitest";
import { analyze, checkProject } from "../server/reviews/service";
import { env } from "../server/core/config";
import { samples } from "./fixtures";

vi.mock("../server/core/config", () => ({
  env: { GROQ_API_KEY: "test-only", GROQ_MODEL: "qwen/test-model" },
}));
afterEach(() => vi.unstubAllGlobals());

test("standard work never contacts an external provider, even when a key exists", async () => {
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  const input = { title: "Project", client: "", message: samples[0].message };
  const standard = await analyze({ ...input, mode: "standard" });
  expect(standard?.mode).toEqual("Standard");
  await expect(analyze({ ...input, mode: "ai" })).rejects.toThrow();
  expect(fetcher).not.toHaveBeenCalled();
});

test("only consented source text is submitted and failures keep an editable review", async () => {
  const message = "Build a website. Respect our member loyalty scheme.";
  const data = { items: [{ field: "Constraints", quote: "member loyalty scheme", status: "Unclear" }] };
  const answer = {
    choices: [{ finish_reason: "stop", message: { content: JSON.stringify(data) } }],
  };
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(Response.json(answer))
    .mockRejectedValueOnce(new Error("Unavailable"));
  vi.stubGlobal("fetch", fetcher);
  const input = {
    title: "Private title",
    client: "Private client",
    message,
    mode: "ai" as const,
    consent: true,
  };
  const ai = await analyze(input);
  expect(ai?.mode).toEqual("AI assisted");
  expect(ai?.aiCheck?.items).toEqual(data.items);
  expect(ai?.original.some((f) => f.issue?.key === "extra-Constraints")).toBe(true);
  const [url, init] = fetcher.mock.calls[0];
  expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
  expect(init.headers.Authorization).toBe("Bearer " + env.GROQ_API_KEY);
  expect(init.redirect).toBe("error");
  const body = JSON.parse(init.body);
  expect(body.messages).toEqual([
    { role: "system", content: expect.any(String) },
    { role: "user", content: message },
  ]);
  expect(body.model).toBe(env.GROQ_MODEL);
  expect(body.response_format).toMatchObject({ type: "json_schema", json_schema: { strict: true } });
  expect(JSON.stringify(body)).not.toContain("Private client");
  expect(JSON.stringify(body)).not.toContain("Private title");
  expect(JSON.stringify(body)).not.toContain(env.GROQ_API_KEY);
  const fallback = await analyze(input);
  expect(fallback?.mode).toEqual("Partial");
  expect(fallback?.editor.rows.some((r) => r.task)).toBe(true);
});

test("an in-project check uses the conversation alone and preserves saved edits even on retry", async () => {
  const message = "Build a bakery website. No login.";
  const review = (await analyze({
    title: "Private title",
    client: "Private client",
    message,
    mode: "standard",
  }))!;
  review.thread = "\n\nCustomers must sign in to see past orders.";
  review.editor.rows[0].edited = "Private notes";
  review.editor.rows[0].checked = true;
  review.editor.list[0].edited = "Private question";
  const prior = structuredClone(review);
  const finding = {
    field: "Features",
    quote: "Customers must sign in",
    status: "Unclear",
    question: "Should past orders require login?",
  };
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        choices: [
          {
            finish_reason: "stop",
            message: {
              content: JSON.stringify({
                items: [finding, finding, { ...finding, quote: "Not in the conversation" }],
              }),
            },
          },
        ],
      }),
    )
    .mockResolvedValueOnce(new Response(null, { status: 429 }));
  vi.stubGlobal("fetch", fetcher);
  await expect(checkProject(message, null)).rejects.toThrow();
  expect(fetcher).not.toHaveBeenCalled();
  const result = await checkProject(message, review);
  expect(JSON.parse(fetcher.mock.calls[0][1].body).messages.at(-1).content).toBe(
    message + review.thread,
  );
  expect(review).toEqual(prior);
  expect(result.aiCheck?.items).toEqual([finding]);
  expect(result.aiCheck?.sourceHash).toMatch(/^[0-9a-f]{64}$/);
  expect(result.original).toEqual(prior.original);
  expect(result.editor).toEqual(prior.editor);
  await expect(checkProject(message, result)).rejects.toThrow(/unchanged/);
  expect(result.aiCheck?.items).toEqual([finding]);
});

test.each([
  { finish_reason: "length", message: { content: '{"items":[]}' } },
  { finish_reason: "stop", message: { content: "invalid JSON" } },
  { finish_reason: "stop", message: { content: '{"items":[{"field":"Unknown"}]}' } },
])("incomplete or invalid Groq responses preserve standard findings", async (choice) => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ choices: [choice] })));
  const input = { title: "Project", client: "", message: samples[0].message };
  const standard = await analyze({ ...input, mode: "standard" });
  const assisted = await analyze({ ...input, mode: "ai", consent: true });
  expect(assisted?.mode).toBe("Partial");
  expect(assisted?.original).toEqual(standard?.original);
});
