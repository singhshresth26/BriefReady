import { afterEach, expect, test, vi } from "vitest";
import { extract, requestBody } from "../server/reviews/provider";

afterEach(() => vi.unstubAllGlobals());
const message = "Build a website.";
const item = { field: "Deliverables", status: "Confirmed", quote: "website" };
const response = (text: string) =>
  Response.json({
    choices: [{ finish_reason: "stop", message: { role: "assistant", content: text } }],
  });

test("malformed responses, rate limits and deadlines trigger the failure path", async () => {
  const mock = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 429 }))
    .mockResolvedValueOnce(response("bad-json"))
    .mockResolvedValueOnce(response(JSON.stringify({ items: [{ ...item, status: "Maybe" }] })))
    .mockResolvedValueOnce(response(JSON.stringify({ items: [{ ...item, task: "invented" }] })))
    .mockRejectedValueOnce(new DOMException("Timeout", "TimeoutError"));
  vi.stubGlobal("fetch", mock);
  for (let i = 0; i < 5; i++) await expect(extract(message, "test")).rejects.toThrow();
});
test("consent and verbatim quotes are required", async () => {
  expect(requestBody.safeParse({ message }).success).toBe(false);
  expect(requestBody.safeParse({ message, consent: true }).success).toBe(true);
  const mock = vi
    .fn()
    .mockResolvedValue(response(JSON.stringify({ items: [item, { ...item, quote: "five pages" }] })));
  vi.stubGlobal("fetch", mock);
  expect(await extract(message, "test")).toEqual([item]);
  const body = JSON.parse(mock.mock.calls[0][1].body);
  expect(body.messages.at(-1)).toEqual({ role: "user", content: message });
  expect(body).not.toHaveProperty("store");
});
