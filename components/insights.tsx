"use client";
import { ShieldCheck, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { score, groups, groupOf, risk } from "@/lib/progress";
import { ignoredCount } from "@/lib/intake";
import type { Finding } from "@/lib/model";
export function Insights({
  rows,
  source,
  previous,
  onChoose,
}: {
  rows: Finding[];
  source: string;
  previous?: number;
  onChoose?: (filter: string) => void;
}) {
  const value = score(rows);
  const [percent, set] = useState(previous ?? 0);
  useEffect(() => {
    const id = requestAnimationFrame(() => set(value));
    return () => cancelAnimationFrame(id);
  }, [value]);
  const ignored = ignoredCount(source);
  return (
    <div className="insights">
      <div className="score-head">
        <strong>
          {previous !== undefined && previous !== value && <small>{previous}% → </small>}
          {value}%
        </strong>{" "}
        ready to quote
        <details>
          <summary>How it works</summary>
          <p>
            Confirmed and excluded details count toward readiness. Questions that affect your price count
            twice, and conflicts count three times. Check the details before quoting.
          </p>
        </details>
      </div>
      <div className="meter">
        <div style={{ width: percent + "%" }} />
      </div>
      <div className="breakdown-strip">
        {groups.map((group) => {
          const count = rows.filter((r) => groupOf(r) === group).length;
          if (!count) return null;
          return (
            <button
              key={group}
              type="button"
              data-group={group}
              disabled={!onChoose || !count}
              onClick={() => onChoose?.(group)}
            >
              <i />
              {count} {group === "Conflicts" && count === 1 ? "Conflict" : group}
            </button>
          );
        })}
      </div>
      {!!ignored && (
        <span className="safety">
          <ShieldCheck size={15} />
          Safety shield · {ignored} suspicious {ignored === 1 ? "instruction" : "instructions"} ignored
        </span>
      )}
    </div>
  );
}
export function Risk({ row }: { row: Finding }) {
  const label = risk(row);
  return label ? (
    <span className="risk-tag">
      <TriangleAlert size={12} />
      {label}
    </span>
  ) : null;
}
