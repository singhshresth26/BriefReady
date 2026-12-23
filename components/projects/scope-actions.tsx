"use client";
import { useState } from "react";
import { api, describe } from "@/lib/api";
import type { Project } from "@/lib/projects";
import { notify } from "../navigation/toasts";
import { Pending } from "../loading";
const choices = [
  ["accepted", "Accept into scope"],
  ["option", "Add as paid option"],
  ["excluded", "Move out of scope"],
] as const;
type Decision = (typeof choices)[number][0];
export function ScopeActions({
  project,
  row,
  disabled,
  update,
}: {
  project: Project;
  row: string;
  disabled: boolean;
  update: (p: Project) => void;
}) {
  const [busy, wait] = useState<Decision | null>(null);
  const [error, fail] = useState("");
  const previous = project.review?.original.find((r) => r.id === row)?.decision;
  async function decide(decision: Decision) {
    if (busy) return;
    wait(decision);
    fail("");
    try {
      const result = await api.decide(project.id, project.version, row, decision);
      update(result);
      notify(
        decision === "option"
          ? "Paid option added. Open Proposal and expand Estimate extra work."
          : decision === "accepted"
            ? "Added to the brief and checklist."
            : "Added to proposal exclusions.",
      );
    } catch (e) {
      fail(describe(e));
    } finally {
      wait(null);
    }
  }
  return (
    <div className="scope-actions">
      <div className="actions">
        {choices
          .filter(([key]) => key !== previous)
          .map(([key, label]) => (
            <button
              key={key}
              type="button"
              disabled={disabled || !!busy || project.archived}
              className="pill small"
              onClick={() => decide(key)}
            >
              {busy === key ? <Pending label="Saving" /> : label}
            </button>
          ))}
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
