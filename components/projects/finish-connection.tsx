"use client";
import { useEffect, useRef, useState } from "react";
import { api, describe } from "@/lib/api";
import type { Service } from "@/lib/task-exports";
import { LoadingPage } from "../loading";

export default function FinishConnection({ service }: { service: Service }) {
  const started = useRef(false);
  const [error, fail] = useState("");
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const query = new URLSearchParams(location.search);
    const fragment = new URLSearchParams(location.hash.slice(1));
    const grant = service === "github" ? query.get("code") : fragment.get("token");
    history.replaceState(history.state, "", location.pathname);
    api
      .finishConnection(service, query.get("state") ?? "", grant ?? "")
      .then(({ project }) => location.replace("/workspace/" + project + "?export=" + service))
      .catch((err) => fail(describe(err)));
  }, [service]);
  if (!error) return <LoadingPage label="Connecting your account" />;
  return (
    <main className="workspace-state">
      <p role="alert">{error}</p>
      <a className="pill" href="/workspace">
        My projects
      </a>
    </main>
  );
}
