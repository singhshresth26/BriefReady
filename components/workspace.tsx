"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import {
  CircleHelp,
  LayoutGrid,
  LogOut,
  ArrowLeft,
  Plus,
  ChevronDown,
  UserRound,
  Mail,
  ChevronRight,
  ArrowUpRight,
} from "lucide-react";
import { eventName, repository, team } from "@/lib/site";
import { api, describe } from "@/lib/api";
import type { Account, Session } from "@/lib/projects";
import { Brand } from "./shared";
import SignIn from "./auth/sign-in";
import Modal from "./modal";
import { usePathname } from "next/navigation";
import { LoadingPage, Pending } from "./loading";
import { Commands } from "./navigation/commands";
import { Toasts } from "./navigation/toasts";

const WorkspaceContext = createContext<{ user: Account; ai: boolean } | null>(null);
export function useAccount() {
  const session = useContext(WorkspaceContext);
  if (!session) throw Error("Workspace is missing");
  return session;
}
function initials(name: string) {
  const words = name.trim().split(/\s+/);
  const parts = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return parts
    .map((word) => Array.from(word)[0])
    .join("")
    .toUpperCase();
}

export default function Workspace({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [session, setSession] = useState<Session | null>(null);
  const [dialog, setDialog] = useState<"help" | "account" | null>(null);
  const [error, setError] = useState("");
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    api
      .session(controller.signal)
      .then(setSession)
      .catch((err) => {
        if (!controller.signal.aborted) setError(describe(err));
      });
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload();
    };
    window.addEventListener("pageshow", restore);
    return () => {
      controller.abort();
      window.removeEventListener("pageshow", restore);
    };
  }, []);
  async function logout() {
    setLeaving(true);
    try {
      await api.logout();
      location.replace("/workspace");
    } catch (err) {
      setLeaving(false);
      setError(describe(err));
    }
  }
  return (
    <main className="workspace">
      <header className="sitebar">
        <Brand />
        {session?.user ? (
          <>
            <nav className="project-links" aria-label="Workspace">
              <a href="/workspace" aria-current={path === "/workspace" ? "page" : undefined}>
                <LayoutGrid size={16} /> Projects
              </a>
              {path !== "/workspace/new" && path !== "/workspace" && (
                <a className="quick-new" href="/workspace/new">
                  <Plus size={16} /> New project
                </a>
              )}
            </nav>
            <div className="workspace-links">
              <Commands />
              <button
                className="help-btn"
                aria-label="Help"
                title="Review guide"
                aria-haspopup="dialog"
                onClick={() => setDialog("help")}
              >
                <CircleHelp size={19} />
              </button>
              <button
                className="account-btn"
                aria-label="Account"
                aria-haspopup="dialog"
                title={session.user.name}
                onClick={() => setDialog("account")}
              >
                <span className="avatar">{initials(session.user.name)}</span>
                <span className="account-name">{session.user.name}</span>
                <ChevronDown size={14} />
              </button>
            </div>
          </>
        ) : (
          <a className="pill small" href="/">
            <ArrowLeft size={14} />
            Home
          </a>
        )}
      </header>
      {error && !session ? (
        <div className="workspace-state">
          <p role="alert">{error}</p>
          <button className="pill small" onClick={() => location.reload()}>
            Try again
          </button>
        </div>
      ) : !session ? (
        <LoadingPage label="Opening your workspace" />
      ) : !session.user ? (
        <SignIn
          initialRegister={path === "/workspace/new"}
          onSuccess={(user) => setSession({ ...session, user })}
        />
      ) : (
        <WorkspaceContext.Provider value={{ user: session.user, ai: session.ai }}>
          {children}
        </WorkspaceContext.Provider>
      )}
      {session?.user && <Toasts key={session.user.id} />}
      {dialog === "account" && session?.user && (
        <Modal title="Your account" icon={UserRound} busy={leaving} close={() => setDialog(null)}>
          <section className="account-identity">
            <span className="avatar" aria-hidden>
              {initials(session.user.name)}
            </span>
            <div>
              <h3>{session.user.name}</h3>
              <p>
                <Mail size={14} aria-hidden />
                {session.user.email}
              </p>
            </div>
          </section>
          <div className="account-actions">
            <a href="/workspace">
              <LayoutGrid size={17} />
              My projects
              <ChevronRight size={16} />
            </a>
            <button type="button" disabled={leaving} onClick={() => setDialog("help")}>
              <CircleHelp size={17} />
              Review guide
              <ChevronRight size={16} />
            </button>
          </div>
          <p className="account-hint">Make sure your changes are saved before signing out.</p>
          {error && <p role="alert">{error}</p>}
          <button className="account-logout" disabled={leaving} aria-busy={leaving} onClick={logout}>
            {leaving ? (
              <Pending label="Signing out" />
            ) : (
              <>
                <LogOut size={16} /> Sign out
              </>
            )}
          </button>
        </Modal>
      )}
      {dialog === "help" && (
        <Modal title="Review guide" icon={CircleHelp} wide close={() => setDialog(null)}>
          <div className="guide">
            <p>
              Press <kbd>Ctrl K</kbd> or <kbd>⌘ K</kbd> to find a project or switch sections.
            </p>
            <details>
              <summary>
                Save and organize projects <ChevronDown size={16} />
              </summary>
              <p>
                Start a project with your client’s message. Save a draft to finish later or review it
                now. You can search, rename, archive or delete projects in My projects.
              </p>
            </details>
            <details>
              <summary>
                Check what the client requested <ChevronDown size={16} />
              </summary>
              <p>
                In Breakdown, select a quote to see it in the original message. Check each missing or
                conflicting detail before you quote.
              </p>
            </details>
            {session?.ai && (
              <details>
                <summary>
                  Check a project with AI <ChevronDown size={16} />
                </summary>
                <p>
                  Open a reviewed project and select AI check next to History. Preview the conversation,
                  give permission and run the check. Choose any suggested questions to add to your reply.
                  You can reopen the results or check again after your client replies.
                </p>
              </details>
            )}
            <details>
              <summary>
                Edit the brief and checklist <ChevronDown size={16} />
              </summary>
              <p>
                Changing a line in your brief updates its task. Edits save automatically. You can return
                to the client’s original words at any time. In Checklist, choose GitHub Issues or Trello
                to turn unfinished tasks into issues or cards.
              </p>
            </details>
            <details>
              <summary>
                Ask questions and track replies <ChevronDown size={16} />
              </summary>
              <p>
                In Reply, check the suggested language or choose another one. Select questions and copy a
                message or create a link. Clients see only the selected questions. You can also paste
                their reply. Open History to see new answers, added work and conflicting details.
              </p>
            </details>
            <details>
              <summary>
                Prepare a proposal <ChevronDown size={16} />
              </summary>
              <p>
                Enter your fee, split payments across stages and print a statement of work. Your hourly
                rate and estimates stay private.
              </p>
            </details>
            <details>
              <summary>
                About BriefReady <ChevronDown size={16} />
              </summary>
              <p>
                {new Intl.ListFormat("en").format(team.members)} built BriefReady as {team.name} for the{" "}
                {eventName}.{" "}
                <a href={repository} className="amber" target="_blank" rel="noopener noreferrer">
                  View on GitHub <ArrowUpRight size={14} />
                </a>
              </p>
            </details>
          </div>
        </Modal>
      )}
    </main>
  );
}
