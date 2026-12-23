import { expect, test } from "vitest";
import { scan } from "../server/reviews/scan";
import { activeTask } from "../lib/draft";
import { readiness } from "../lib/model";

test("does not turn the subject of a landing page into another deliverable", () => {
  const result = scan("Build a landing page for our app.");
  expect(result.filter(activeTask).map((f) => f.value)).toEqual(["Build the landing page"]);
});
test("preserves the requested change, timing constraint and organisation context", () => {
  const result = scan("Redesign our website for our team. Go live before 15 May 2027.");
  expect(result.filter(activeTask).map((f) => f.value)).toEqual(["Redesign the website"]);
  expect(result.find((r) => r.field === "Timeline")?.value).toEqual("before 15 May 2027");
});
test("a condition on a separate feature leaves the main deliverable intact", () => {
  const result = scan("Build a website, and add billing if we secure funding.");
  expect(result.filter(activeTask).map((f) => f.value)).toEqual(["Build the website"]);
  expect(result.find((r) => r.name === "Billing")?.status).toBe("Unclear");
});
test("never promote a new model suggestion directly to the checklist", () => {
  const source = "Build a website. Incorporate the old loyalty scheme.";
  const rows = scan(source, [{ quote: "old loyalty scheme", field: "Features", status: "Confirmed" }]);
  expect(rows.filter(activeTask)).toHaveLength(1);
  expect(rows.find((f) => f.name === "Check wording")?.status).toBe("Unclear");
});
test("lower priority decisions produce a clarification state", () => {
  const result = scan(
    "Design a modern logo. Supply SVG. Deadline 2027-06-01. Budget $250. Sign-off after two revisions.",
  );
  expect(readiness(result, false).label).toBe("Needs clarification");
});
