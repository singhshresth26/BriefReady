import { z } from "zod";
import { fields, limit } from "../../lib/model";
import { filters } from "../../lib/projects";
import { languages } from "../../lib/reply-language";

export const version = z.int().positive();
export const aiCheckSchema = z.strictObject({
  version,
  consent: z.literal(true, "Confirm that AI can review this conversation."),
});
export const projectId = z.uuid("This project link is incomplete. Open it from My projects.");
const title = z.string().trim().min(1, "Name your project.").max(100);
const client = z.string().trim().max(100);
const message = z.string().max(limit, "Messages can have up to 10,000 characters.");
export const requestSchema = z
  .strictObject({
    title,
    client,
    message,
    mode: z.enum(["draft", "standard", "ai"]),
    consent: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.mode !== "draft" && !data.message.trim())
      ctx.addIssue({ code: "custom", message: "Enter the client message." });
    if (data.mode === "ai" && data.consent !== true)
      ctx.addIssue({
        code: "custom",
        message: "Confirm that AI can review this message or choose Standard.",
      });
  });
export const updateSchema = z.strictObject({ version, request: requestSchema });
export const metaSchema = z
  .strictObject({
    version,
    title: title.optional(),
    client: client.optional(),
    archived: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 1, "Supply a change.");
export const listSchema = z.strictObject({
  status: z.enum(filters).default("All"),
  summary: z.literal("true").optional(),
  query: z.string().trim().max(100).default(""),
  archived: z.enum(["true", "false"]).default("false"),
  page: z.coerce.number().int().min(1).max(100000).default(1),
});
export const removeSchema = z.strictObject({ version });
const text = z.string().max(limit);
const row = z.strictObject({
  id: z.string().max(80),
  edited: text.optional(),
  checked: z.boolean().optional(),
  deleted: z.boolean().optional(),
  skipTask: z.boolean().optional(),
  custom: z
    .strictObject({ field: z.enum(fields), task: z.boolean(), value: text.trim().min(1) })
    .optional(),
});
const question = z.strictObject({
  key: z.string().max(120),
  selected: z.boolean(),
  edited: text.optional(),
  custom: text.trim().min(1).optional(),
});
export const editorSchema = z.strictObject({
  version,
  tone: z.enum(["Chat", "Email", "Firm boundary"]),
  language: z.enum(languages).optional(),
  format: z.enum(["Plain text", "Markdown"]),
  rows: z.array(row).max(500),
  list: z.array(question).max(500),
});
export type Edits = z.infer<typeof editorSchema>;

const numberInput = z.string().regex(/^(?:\d{1,10}(?:\.\d{1,2})?)?$/);
export const proposalSchema = z.strictObject({
  version,
  proposal: z
    .strictObject({
      issued: z.iso.date().optional(),
      validUntil: z.iso.date().optional(),
      changes: z.string().max(2000).optional(),
      provider: z.string().max(160),
      timing: z.string().max(3000),
      approval: z.string().max(3000),
      assumptions: z.string().max(5000),
      currency: z.enum(["INR", "USD", "EUR", "GBP"]),
      amount: numberInput,
      split: z
        .array(z.number().int().min(0).max(100))
        .length(3)
        .refine((parts) => parts.reduce((sum, n) => n + sum, 0) === 100),
      hours: numberInput,
      rate: numberInput,
      options: z
        .array(
          z.strictObject({
            label: z.string().max(160),
            findingId: z.string().min(1).max(80).optional(),
            low: numberInput,
            high: numberInput,
            enabled: z.boolean(),
          }),
        )
        .max(12),
    })
    .refine((p) => !p.issued || !p.validUntil || p.validUntil >= p.issued, "Check proposal dates."),
});
export const replySchema = z.strictObject({ version, text: z.string().trim().min(1).max(limit) });
