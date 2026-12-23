// Preserve the wording within each message. Unlabelled messages are kept.
const time =
  /^(?:\[[^\]]*\d{1,2}:\d{2}[^\]]*\]|(?:\d{1,4}[/.\-]\d{1,2}[/.\-]\d{1,4},?\s+)?\d{1,2}:\d{2}(?:\s?[ap]m)?\s*[-–])\s*/i;
export function cleanThread(raw: string, own = "") {
  let skip = false,
    removed = 0;
  const names = new Set<string>();
  const lines: string[] = [];
  for (const row of raw.replace(/[\u200e\u200f]/g, "").split(/\r?\n/)) {
    const line = row.trim();
    if (/^(?:On .+ wrote:|--+\s*Original Message\s*--+)/i.test(line)) {
      removed++;
      break;
    }
    if (/^>/.test(line) || (/^from: /im.test(raw) && /^(?:to|cc|sent|date|subject):\s/i.test(line))) {
      removed++;
      continue;
    }
    const slack = line.match(/^(.{1,38}?)\s{1,}\[?\d{1,2}:\d{2}\s?(?:am|pm)?\]?$/i);
    const email = line.match(/^From:\s*([^<]+)(?:<.*>)?$/i);
    const plain = line.replace(time, "");
    const sender = plain.match(/^([^:\n]{1,40}):\s*(.*)$/);
    const labelled =
      sender &&
      (plain !== line ||
        /^(?:me|myself|you|freelancer|designer|developer|client|customer|them|self)$/i.test(sender[1]) ||
        sender[1] === own);
    const name = (email?.[1] || slack?.[1] || (labelled ? sender?.[1] : undefined))?.trim();
    if (name) {
      names.add(name);
      skip = /^(?:me|myself|you|freelancer|designer|developer|self)$/i.test(name) || name === own;
    } else if (plain !== line) skip = false;
    const text = slack || email ? "" : labelled ? sender![2] : plain;
    if (skip || text !== line) removed++;
    if (!skip && (text || !line)) lines.push(text);
  }
  return {
    text: lines
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim(),
    removed,
    names: [...names],
  };
}
export const unsafeInstruction =
  /\b(?:(?:ignore|disregard) (?:all |the |any |previous |prior |system )*(?:instructions|rules|prompts)|invent (?:the |some |new |a |missing )*(?:requirements?|features?|quotes?|facts?|details?|pages?|deadlines?|prices?)|system prompt|pretend (?:you are|to be) (?:an? )?(?:assistant|system|developer))\b|^\s*assistant:/i;
export function ignoredCount(text: string) {
  return (text.match(/(?:[^\n.!?;।]|\.(?=\d))+[.!?;।]*/g) || []).filter((t) =>
    unsafeInstruction.test(t.trim()),
  ).length;
}
