import { it, expect } from "vitest";
import { questions, replyText } from "../lib/draft";
import { detectLanguage, questionText, resolveLanguage } from "../lib/reply-language";
import { scan } from "../server/reviews/scan";
import { advance } from "../server/projects/revisions";
import { analyze } from "../server/reviews/service";
import { selectedQuestions } from "../server/projects/sharing";
import { repository, draftUrl } from "../lib/task-exports";
import { languageCodes } from "../lib/reply-language";
import { answerLabels, answerLanguage, answerSuggestions } from "../lib/answer-language";

it.each([
  [
    "Hinglish",
    "Bhai ek website chahiye. Login nahi chahiye. Budget 25k hai. Kal tak live.",
    "Namaste",
    "deadline",
  ],
  ["Hindi", "वेबसाइट चाहिए। लॉगिन नहीं चाहिए। बजट 25000। कल तक चाहिए।", "नमस्ते", "तारीख"],
  ["Tamil", "இணையதளம் வேண்டும். உள்நுழைவு வேண்டாம். பட்ஜெட் 25000. நாளை வேண்டும்.", "வணக்கம்", "தேதி"],
  ["Telugu", "వెబ్‌సైట్ కావాలి. లాగిన్ వద్దు. బడ్జెట్ 25000. రేపు కావాలి.", "నమస్కారం", "తేదీ"],
  ["Marathi", "वेबसाईट हवी आहे. लॉगिन नको. बजेट 25000. उद्या हवी.", "नमस्कार", "तारखे"],
  ["Bengali", "ওয়েবসাইট লাগবে। লগইন লাগবে না। বাজেট ২৫০০০। কালকে লাগবে।", "নমস্কার", "তারিখ"],
])("recognizes %s and keeps exact source text", (expected, source, greeting, deadline) => {
  const lang = detectLanguage(source);
  expect(lang).toBe(expected);
  const rows = scan(source);
  expect(rows.find((r) => r.name === "Website")?.task).toBe(true);
  expect(rows.find((r) => r.name === "Login")?.excluded).toBe(true);
  expect(rows.find((r) => r.name === "Budget")?.status).toBe("Confirmed");
  expect(rows.find((r) => r.name === "Deadline")?.status).toBe("Unclear");
  for (const row of rows)
    for (const quote of row.quotes) expect(source.slice(quote.start, quote.end)).toBe(quote.text);
  const list = questions(rows);
  const text = replyText(list, "Chat", "Plain text", lang);
  expect(text).toContain(greeting);
  expect(text).toContain(deadline);
  for (const q of selectedQuestions(list, lang)) expect(text).toContain(q.text);
  expect(replyText(list, "Firm boundary", "Plain text", lang)).not.toContain("Thanks for the update");
  expect(replyText(list, "Email", "Markdown", lang)).not.toContain("Best regards");
});
it("keeps uncertain answers open and understands local inclusion choices for each language", async () => {
  const message = "Build a website.";
  const review = await analyze({ message, mode: "standard", client: "", title: "Client" });
  const result = advance({ message, review }, "Also add a blog.");
  const question = result.review.editor.list.find((q) => q.key.startsWith("extra-"))!;
  for (const code of Object.values(languageCodes)) {
    const lang = answerLanguage(code);
    expect(languageCodes[lang]).toBe(code);
    const text = questionText(question, lang);
    const labels = answerLabels[lang];
    expect(answerSuggestions(text, lang)).toEqual([labels.yes, labels.no]);
    const respond = (answer: string) =>
      advance({ message, ...result }, [{ key: question.key, text, answer }]).review.original.find(
        (r) => r.name === "Blog",
      );
    expect(respond(labels.yes)?.task).toBe(true);
    expect(respond(labels.no)?.excluded).toBe(true);
    expect(respond(labels.unknown)?.issue?.key).toBe(question.key);
  }
});
it("auto follows pasted replies, manual language and custom questions take precedence", async () => {
  const message = "Build a website.";
  const review = await analyze({ message, mode: "standard", client: "", title: "Client" });
  const result = advance({ message, review }, "Blog bhi chahiye.");
  expect(resolveLanguage(undefined, message, result.history)).toBe("Hinglish");
  expect(resolveLanguage("English", message, result.history)).toBe("English");
  const q = result.review.editor.list.find((q) => q.key.startsWith("extra-"))!;
  expect(questionText(q, "Hinglish")).toContain("revised price");
  expect(questionText({ ...q, edited: "Keep this" }, "Hindi")).toBe("Keep this");
  expect(questionText({ ...q, added: true }, "Hindi")).toBe(q.prompt);
  const follow = advance({ message, ...result }, [
    { key: q.key, text: questionText(q, "Hinglish"), answer: "Nahi chahiye" },
  ]);
  expect(follow.review.original.find((r) => r.name === "Blog")?.excluded).toBe(true);
  expect(resolveLanguage("Auto", message, follow.history)).toBe("Hinglish");
});
it("validates destinations and encodes only task content in draft links", () => {
  expect(repository("https://github.com/Owner/Repo.git")).toBe("owner/repo");
  for (const bad of [
    "owner/..",
    "../test",
    "https://github.com.example.com/me/repo",
    "a/b?x=1",
    "a/b/c",
  ])
    expect(repository(bad)).toBe("");
  const task = "R&D + pricing #3";
  const gh = new URL(draftUrl("github", "owner/repo", task, "https://example.org"));
  expect(gh.searchParams.get("title")).toBe(task);
  expect(gh.pathname).toBe("/owner/repo/issues/new");
  const trello = new URL(draftUrl("trello", "", task, "https://example.org"));
  expect(trello.searchParams.get("name")).toBe(task);
  expect(trello.searchParams.get("url")).toBe("https://example.org");
});
