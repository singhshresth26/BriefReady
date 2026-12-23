"use client";

import { useEffect } from "react";
import { api } from "@/lib/api";
import type { Activity } from "@/lib/projects";

function message(item: Activity) {
  if (item.kind === "approved") return "Your client approved the scope. View the receipt in Proposal.";
  if (item.kind === "answers") return "Your client sent answers. See what changed in History.";
  if (item.kind === "reply") return "Reply added. See what changed in History.";
  if (item.kind === "draft") return "Draft saved.";
  if (item.kind === "complete") return "All tasks are checked off.";
  if (item.kind === "partial") return "Your brief is ready. The additional AI check didn’t finish.";
  return "Your brief is ready to review.";
}

export function activityChanged() {
  window.dispatchEvent(new Event("projects-changed"));
}

export type Notice = { text: string; project?: string; href?: string };

export function useProjectUpdates(show: (notice: Notice) => void) {
  useEffect(() => {
    const controller = new AbortController();
    let checking = false;
    let queued = false;
    let delivered = new Set<string>();
    function available() {
      if (controller.signal.aborted || document.hidden) return false;
      const dialog = document.querySelector("dialog[open]");
      // React can detach the dialog before its close event reaches the document.
      if (dialog) {
        dialog.addEventListener("close", refresh, { once: true, signal: controller.signal });
        return false;
      }
      return true;
    }
    const refresh = async () => {
      if (!available()) return;
      if (checking) {
        queued = true;
        return;
      }
      checking = true;
      try {
        const { items, unread, asOf } = await api.notifications(controller.signal);
        if (!available() || !unread) return;
        const pending = items.filter((item) => !item.read);
        if (
          pending.some(
            (item) => !delivered.has(item.id) && ["answers", "reply", "approved"].includes(item.kind),
          )
        ) {
          window.dispatchEvent(new Event("client-activity"));
        }
        // Collapse a backlog into one alert. Acknowledge only this snapshot.
        if (unread > 2 || pending.length !== unread) {
          if (!delivered.has(pending[0]?.id)) {
            show({
              text:
                unread === 1 ? "One project has a new update." : unread + " projects have new updates.",
              href: "/workspace",
            });
          }
        } else {
          for (const item of pending) {
            if (!delivered.has(item.id)) {
              show({ project: item.title, text: message(item), href: "/workspace/" + item.projectId });
            }
          }
        }
        delivered = new Set(pending.map((item) => item.id));
        if (unread === 1 && pending.length === 1) await api.markRead({ id: pending[0].id });
        else await api.markRead({ through: asOf });
      } catch {
        // Retry on the next refresh without interrupting work or repeating a toast.
      } finally {
        checking = false;
        if (queued) {
          queued = false;
          void refresh();
        }
      }
    };
    void refresh();
    const timer = window.setInterval(refresh, 12000);
    window.addEventListener("focus", refresh);
    window.addEventListener("projects-changed", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("projects-changed", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [show]);
}
