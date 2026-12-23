"use client";

import { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import { api, describe } from "@/lib/api";
import type { Project, Confirmation } from "@/lib/projects";
import { Skeleton } from "../loading";
import { activityChanged } from "../navigation/notifications";
import Review from "../review";
import Modal from "../modal";
import Composer from "./composer";

export default function ProjectView({ id }: { id: string }) {
  const [project, setProject] = useState<Project | null>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState<Confirmation | null>(null);
  useEffect(() => {
    const cancel = new AbortController();
    api
      .project(id, cancel.signal)
      .then(setProject)
      .catch((err) => {
        if (!cancel.signal.aborted) setError(describe(err));
      });
    return () => cancel.abort();
  }, [id]);
  const [epoch, bump] = useState(0);
  const [unsaved, setUnsaved] = useState(false);
  const [stale, setStale] = useState(false);
  useEffect(() => {
    if (!project?.review || editing) return;
    let live = true,
      checking = false;
    const check = async () => {
      if (!live || checking || document.hidden) return;
      checking = true;
      try {
        const event = await api.activity(id);
        if (
          !live ||
          event.version <= project.version ||
          !["answers", "reply", "approved"].includes(event.kind ?? "")
        )
          return;
        const approval = event.kind === "approved" && event.version === project.version + 1;
        if (unsaved && !approval) {
          setStale(true);
          return;
        }
        const latest = await api.project(id, new AbortController().signal);
        if (!live) return;
        const newApproval =
          approval &&
          latest.version === event.version &&
          (latest.approvals?.length ?? 0) === (project.approvals?.length ?? 0) + 1;
        if (unsaved && !newApproval) {
          setStale(true);
          return;
        }
        setProject(latest);
        if (!newApproval) bump((n) => n + 1);
        setStale(false);
        activityChanged();
      } catch {
        /* Reconnect at the next poll. */
      } finally {
        checking = false;
      }
    };
    const timer = setInterval(check, 3000);
    window.addEventListener("focus", check);
    return () => {
      live = false;
      clearInterval(timer);
      window.removeEventListener("focus", check);
    };
  }, [project, id, unsaved, editing]);
  if (error)
    return (
      <div className="workspace-state">
        <p role="alert">{error}</p>
        <a href="/workspace" className="pill small">
          My projects
        </a>
      </div>
    );
  if (!project) return <Skeleton type="review" />;
  if (!project.review || editing)
    return <Composer project={project} cancel={project.review ? () => setEditing(false) : undefined} />;
  return (
    <>
      {stale && (
        <p className="notice" role="alert">
          This project has changed. Keep a copy of any unsaved work before reloading.
        </p>
      )}
      <Review
        key={(project.history?.at(-1)?.id || id) + epoch}
        onDirty={setUnsaved}
        update={(result) => {
          setProject(result);
          bump((n) => n + 1);
          activityChanged();
        }}
        project={project}
        analysis={project.review}
        refresh={setProject}
        onSaved={(editor, { version, shareUntil, approvalUntil }) =>
          setProject((prev) =>
            prev?.review
              ? { ...prev, version, shareUntil, approvalUntil, review: { ...prev.review, editor } }
              : prev,
          )
        }
        editRequest={() => {
          setEditing(true);
          window.scrollTo(0, 0);
        }}
        confirm={setConfirm}
      />
      {confirm && (
        <Modal icon={RotateCcw} destructive title={confirm.title} close={() => setConfirm(null)}>
          <p>{confirm.detail}</p>
          <div className="actions mt-7 justify-end">
            <button className="pill small" onClick={() => setConfirm(null)}>
              Cancel
            </button>
            <button
              className="pill primary small"
              onClick={() => {
                confirm.action();
                setConfirm(null);
              }}
            >
              {confirm.label}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
