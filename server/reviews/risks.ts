import { span, unknownValue, type Field, type Finding, type Span } from "../../lib/model";
type Rule = [RegExp, Field, string, string, string, string];
const rules: Rule[] = [
  [
    /\b(?:asap|urgent(?:ly)?|jaldi|as soon as possible)\b/i,
    "Timeline",
    "Rush request",
    "Deadline risk",
    "Which date is essential, and what can wait if time is short?",
    "A rush job may leave little time for testing.",
  ],
  [
    /\b(?:should be quick|just (?:a )?(?:small|quick) (?:fix|change)|bas thoda)\b/i,
    "Deliverables",
    "Unestimated changes",
    "Extra work",
    "Could you list each change so I can estimate the time first?",
    "Small changes may involve other parts of the project.",
  ],
  [
    /\b(?:budget[- ]friendly|cheap|low budget|affordable)\b/i,
    "Constraints",
    "Unclear price limit",
    "Price may change",
    "What spending range should I keep in mind?",
    "An agreed limit helps decide what fits.",
  ],
  [
    /\b(?:just )?(?:a )?(?:simple )?clone\b/i,
    "Features",
    "Unspecified features",
    "High rework risk",
    "Which features of the reference should we include, and which can we leave out?",
    "A reference can include hidden screens and workflows.",
  ],
  [
    /\b(?:unlimited (?:changes|edits|revisions)|revisions? unlimited)\b/i,
    "Approval",
    "Unlimited revisions",
    "High rework risk",
    "Can we agree on a fixed number of revision rounds and price extra changes separately?",
    "Without a limit, revisions can continue after delivery.",
  ],
  [
    /\b(?:send|provide|supply|share) (?:the )?(?:copy|content|text|photos|images) later\b|\bcontent baad (?:me|mein)\b/i,
    "Content",
    "Content arriving later",
    "Content delay",
    "When will the final content arrive, and can we move the launch date if it’s delayed?",
    "Waiting for materials can hold up delivery.",
  ],
  [
    /\b(?:razorpay|stripe|paypal|payment gateway|third[- ]party api)\b/i,
    "Features",
    "Outside service",
    "Third-party dependency",
    "Who will set up the service account, provide access and cover its fees?",
    "Access, approval and fees depend on another provider.",
  ],
];
export function flagRisks(source: string, lines: Span[], rows: Finding[]) {
  for (const [re, field, name, risk, prompt, reason] of rules) {
    const line = lines.find((l) => re.test(l.text));
    if (!line) continue;
    const match = line.text.match(re)!;
    const before = line.text.slice(0, match.index);
    if (
      /\b(?:no|without|not|exclude|avoid)\s*$/i.test(before) ||
      /^\s+(?:nahi|not needed)/i.test(line.text.slice(match.index! + match[0].length))
    )
      continue;
    const existing = rows.find(
      (r) =>
        r.issue &&
        ((name === "Rush request" && r.issue.key === "date") ||
          (name === "Unclear price limit" && r.issue.key === "budget")),
    );
    if (existing) {
      existing.risk = risk;
      continue;
    }
    rows.push({
      field,
      name,
      risk,
      id: "item-" + rows.length,
      status: "Unclear",
      value: unknownValue,
      quotes: [span(source, line.start + match.index!, match[0])],
      issue: { key: "risk-" + name, reason, prompt, priority: 3 },
    });
  }
}
