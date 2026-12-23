"use client";

import { useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";

type PageChange = Event & {
  destination: { sameDocument: boolean; url: string };
  downloadRequest: string | null;
  signal: AbortSignal;
};

function label(path: string) {
  if (path === "/workspace/new") return "Opening a new project";
  if (path === "/workspace") return "Opening your workspace";
  if (path.startsWith("/workspace/")) return "Opening project";
  if (path === "/signup") return "Opening sign up";
  if (path === "/login") return "Opening login";
  return "Opening BriefReady";
}

// Observe full document navigations without taking over the browser's
// history, hash links, downloads or unsaved-change prompts.
export function RouteFeedback() {
  const [message, setMessage] = useState("");
  useEffect(() => {
    const nav = (window as Window & { navigation?: EventTarget }).navigation;
    if (!nav) return;
    let timer: ReturnType<typeof setTimeout>;
    const reset = () => {
      clearTimeout(timer);
      setMessage("");
    };
    const pending = (event: Event) => {
      const { destination, signal, downloadRequest } = event as PageChange;
      reset();
      if (destination.sameDocument || downloadRequest != null || !destination.url) return;
      const url = new URL(destination.url);
      if (url.origin !== location.origin) return;
      signal.addEventListener("abort", reset, { once: true });
      // Fast responses go straight to the destination's own loading UI.
      timer = setTimeout(() => setMessage(label(url.pathname)), 180);
    };
    nav.addEventListener("navigate", pending);
    nav.addEventListener("navigateerror", reset);
    window.addEventListener("pageshow", reset);
    return () => {
      clearTimeout(timer);
      nav.removeEventListener("navigate", pending);
      nav.removeEventListener("navigateerror", reset);
      window.removeEventListener("pageshow", reset);
    };
  }, []);
  if (!message) return null;
  return (
    <div className="route-feedback" role="status">
      <span>
        <LoaderCircle size={15} className="animate-spin" />
        {message}…
      </span>
    </div>
  );
}
