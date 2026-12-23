"use client";
import { useEffect, useState } from "react";
import { ArrowUpRight, CheckCircle2 } from "lucide-react";
import { api, describe } from "@/lib/api";
import { LoadingPage, Pending } from "./loading";
import { Brand } from "./shared";

import { answerLabels, answerLanguage, answerSuggestions } from "@/lib/answer-language";
import { languageCodes, type ReplyLanguage } from "@/lib/reply-language";

export default function ClientQuestions({ token }: { token: string }) {
  const [questions, set] = useState<string[] | null>(null);
  const [language, setLanguage] = useState<ReplyLanguage>("English");
  const labels = answerLabels[language];
  const [answers, write] = useState<string[]>([]);
  const [error, fail] = useState("");
  const [done, finish] = useState(false);
  const [busy, wait] = useState(false);
  useEffect(() => {
    let active = true;
    api
      .shared(token)
      .then(({ questions, locale }) => {
        if (active) {
          set(questions);
          setLanguage(answerLanguage(locale));
          write(questions.map(() => ""));
        }
      })
      .catch((e) => {
        if (active) fail(describe(e));
      });
    return () => {
      active = false;
    };
  }, [token]);
  function change(i: number, value: string) {
    write((previous) => previous.map((a, n) => (n === i ? value : a)));
  }
  if (!questions && !error) return <LoadingPage label="Opening your questions" />;
  return (
    <main className="answer-page" lang={languageCodes[language]}>
      <header className="sitebar">
        <Brand />
        <span className="eyebrow">{labels.title}</span>
      </header>
      <div className="answer-wrap">
        {done ? (
          <div role="status">
            <CheckCircle2 size={38} className="amber mb-6" />
            <h1>
              {labels.sent}
              <span className="amber">.</span>
            </h1>
            <p>{labels.thanks}</p>
          </div>
        ) : !questions ? (
          <div role="alert">
            <h1>Link unavailable</h1>
            <p>{error}</p>
          </div>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy) return;
              wait(true);
              fail("");
              try {
                await api.answer(token, answers);
                finish(true);
                window.scrollTo(0, 0);
              } catch (error) {
                fail(describe(error));
              } finally {
                wait(false);
              }
            }}
          >
            <div className="eyebrow section-label">
              {questions.length}
              {language === "Bengali" ? "" : " "}
              {questions.length === 1 ? labels.one : labels.many}
            </div>
            <h1>
              {labels.heading}
              <span className="amber">.</span>
            </h1>
            <p>{labels.instructions}</p>
            {questions.map((q, i) => (
              <section key={i}>
                <label htmlFor={"q" + i}>
                  <small>{String(i + 1).padStart(2, "0")}</small>
                  {q}
                </label>
                <div className="answer-chips">
                  {[...answerSuggestions(q, language), labels.unknown].map((choice) => (
                    <button
                      key={choice}
                      type="button"
                      disabled={busy}
                      aria-pressed={answers[i] === choice}
                      onClick={() => change(i, choice)}
                    >
                      {choice}
                    </button>
                  ))}
                </div>
                <textarea
                  id={"q" + i}
                  readOnly={busy}
                  maxLength={1000}
                  rows={3}
                  value={answers[i] || ""}
                  onChange={(e) => change(i, e.target.value)}
                  placeholder={labels.placeholder}
                />
              </section>
            ))}
            {error && <p role="alert">{error}</p>}
            <button
              className="pill primary"
              aria-busy={busy}
              disabled={busy || !answers.some((a) => a.trim())}
            >
              {busy ? <Pending label={labels.sending} /> : labels.send}
              {!busy && <ArrowUpRight size={17} />}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
