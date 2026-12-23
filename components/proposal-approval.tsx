"use client";
import { useState, useEffect } from "react";
import { CheckCircle2, Printer } from "lucide-react";
import { api, describe } from "@/lib/api";
import type { PublicScope } from "@/lib/proposal";
import { Statement } from "./statement";
import { Brand } from "./shared";
import { Pending, Skeleton } from "./loading";

export default function ProposalApproval({ token }: { token: string }) {
  const [data, set] = useState<PublicScope | null>(null);
  const [name, type] = useState("");
  const [consent, check] = useState(false);
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  useEffect(() => {
    const cancel = new AbortController();
    api
      .viewProposal(token, cancel.signal)
      .then(set)
      .catch((e) => {
        if (!cancel.signal.aborted) fail(describe(e));
      });
    return () => cancel.abort();
  }, [token]);
  async function approve() {
    if (!data || busy || !consent || !name.trim()) return;
    wait(true);
    fail("");
    try {
      set({ ...data, receipt: await api.approve(token, name.trim(), consent) });
    } catch (e) {
      fail(describe(e));
    } finally {
      wait(false);
    }
  }
  return (
    <main className="approval-page">
      <header className="sitebar">
        <Brand />
        {data && (
          <button className="pill small" onClick={() => window.print()}>
            <Printer size={15} />
            Print
          </button>
        )}
      </header>
      {data ? (
        <>
          <Statement scope={data.scope} receipt={data.receipt} />
          {data.receipt ? (
            <p className="approval-done">
              <CheckCircle2 size={20} />
              Scope locked. Save a copy for your records.
            </p>
          ) : (
            <form
              className="approval-form"
              onSubmit={(e) => {
                e.preventDefault();
                void approve();
              }}
            >
              <h2>Approve this proposal</h2>
              <p>Your name and the approval time will be recorded with this exact version.</p>
              <label>
                Your full name
                <input
                  type="text"
                  autoComplete="name"
                  required
                  maxLength={120}
                  value={name}
                  onChange={(e) => type(e.target.value)}
                  disabled={busy}
                />
              </label>
              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  required
                  checked={consent}
                  disabled={busy}
                  onChange={(e) => check(e.target.checked)}
                />
                I confirm this scope and payment schedule.
              </label>
              <button className="pill primary" disabled={busy || !name.trim() || !consent}>
                {busy ? <Pending label="Recording approval" /> : "Approve and lock scope"}
              </button>
            </form>
          )}
        </>
      ) : (
        !error && <Skeleton type="review" />
      )}
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
    </main>
  );
}
