"use client";

import { useState } from "react";
import { ArrowRight, Check, FileCheck2, FileSearch, History, MessagesSquare } from "lucide-react";

const features = [
  {
    name: "Review the request",
    icon: FileSearch,
    title: "Find what could change your price.",
    description:
      "Paste a chat in English, Hinglish or another supported language. Choose your name to leave out your own messages.",
    details: [
      "Check a deadline, budget or deliverable against the client’s exact words.",
      "See why a vague request or a conflicting instruction needs an answer.",
    ],
  },
  {
    name: "Collect client answers",
    icon: MessagesSquare,
    title: "Send only the questions you choose.",
    description:
      "Share selected questions with a one-time link. Your client can answer from a phone without creating an account.",
    details: [
      "Keep your notes, checklist and rates out of the client’s view.",
      "See answers in the project and see a brief alert when they arrive.",
    ],
  },
  {
    name: "Track changes",
    icon: History,
    title: "Spot new work in the next reply.",
    description:
      "Paste a follow-up when a client replies in chat or email. Compare it with the original request before agreeing to more work.",
    details: [
      "Review new requests separately from the work already agreed.",
      "Look back through History to see what changed and which questions were answered.",
    ],
  },
  {
    name: "Prepare a proposal",
    icon: FileCheck2,
    title: "Put the agreement in writing.",
    description:
      "Set your own rate and compare the hours for different options. Choose a final fee and split it across three payment stages.",
    details: [
      "List deliverables, exclusions, deadlines and approval criteria.",
      "Print the proposal or save it as a PDF without sharing your private estimates.",
    ],
  },
];

export function ProjectFeatures() {
  const [selected, select] = useState(0);
  const current = features[selected];
  const Icon = current.icon;
  return (
    <section className="fold project-features" id="features" aria-labelledby="features-title">
      <div className="wrap feature-layout">
        <div data-reveal>
          <div className="section-label eyebrow">Inside a project</div>
          <h2 id="features-title">
            From first message to final quote<span className="amber">.</span>
          </h2>
          <div className="feature-options" role="group" aria-label="Project features">
            {features.map(({ name, icon: FeatureIcon }, i) => (
              <button
                type="button"
                key={name}
                aria-pressed={selected === i}
                aria-controls="feature-detail"
                onClick={() => select(i)}
              >
                <FeatureIcon size={18} />
                {name}
                <ArrowRight size={16} />
              </button>
            ))}
          </div>
        </div>
        <div id="feature-detail" aria-live="polite" aria-atomic="true" data-reveal>
          <article key={current.name}>
            <div className="feature-symbol" aria-hidden="true">
              <Icon size={35} strokeWidth={1.5} />
            </div>
            <h3>{current.title}</h3>
            <p>{current.description}</p>
            <ul>
              {current.details.map((detail) => (
                <li key={detail}>
                  <Check size={17} />
                  {detail}
                </li>
              ))}
            </ul>
          </article>
        </div>
      </div>
    </section>
  );
}
