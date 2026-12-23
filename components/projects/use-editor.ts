"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, describe, RequestError } from "@/lib/api";
import { activityChanged } from "../navigation/notifications";
import type { Editor } from "@/lib/projects";

type SaveState = "Saved" | "Saving" | "Unsaved" | "Conflict";
export type Saved = (editor: Editor, response: Awaited<ReturnType<typeof api.saveEditor>>) => void;

export function useEditor(id: string, initialVersion: number, initial: Editor, onSaved: Saved) {
  const [rows, setRows] = useState(initial.rows);
  const [list, setList] = useState(initial.list);
  const [tone, setTone] = useState(initial.tone);
  const [format, setFormat] = useState(initial.format);
  const [language, setLanguage] = useState(initial.language ?? "Auto");
  const [state, setState] = useState<SaveState>("Saved");
  const [error, setError] = useState("");
  const revision = useRef(initialVersion);
  const latest = useRef(initial);
  const persisted = useRef(initial);
  const writing = useRef(false);
  const conflicted = useRef(false);
  const onDone = useRef(onSaved);
  useEffect(() => {
    onDone.current = onSaved;
  }, [onSaved]);

  // Serialize writes per project. Changes made while a request is in flight
  // are sent against the version returned by that request.
  const flush = useCallback(async () => {
    if (writing.current || conflicted.current || persisted.current === latest.current) return;
    writing.current = true;
    setState("Saving");
    setError("");
    try {
      while (persisted.current !== latest.current) {
        const next = latest.current;
        const response = await api.saveEditor(id, revision.current, next);
        if (response.activityChanged) activityChanged();
        revision.current = response.version;
        persisted.current = next;
        onDone.current(next, response);
      }
      setState("Saved");
    } catch (err) {
      conflicted.current = err instanceof RequestError && err.status === 409;
      setState(conflicted.current ? "Conflict" : "Unsaved");
      setError(describe(err));
    } finally {
      writing.current = false;
    }
  }, [id]);

  useEffect(() => {
    const prev = latest.current;
    if (
      prev.rows === rows &&
      prev.list === list &&
      prev.format === format &&
      prev.tone === tone &&
      (prev.language ?? "Auto") === language
    )
      return;
    latest.current = { rows, list, tone, format, language };
    if (conflicted.current) return;
    setState("Saving");
    const timer = setTimeout(flush, 350);
    return () => clearTimeout(timer);
  }, [rows, list, tone, format, language, flush]);

  useEffect(() => {
    function warn(e: BeforeUnloadEvent) {
      if (latest.current === persisted.current) return;
      e.preventDefault();
      e.returnValue = true;
    }
    function hidden() {
      if (document.hidden) void flush();
    }
    window.addEventListener("beforeunload", warn);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [flush]);
  // Approvals, proposals and AI reports can advance the version without replacing this editor.
  useEffect(() => {
    revision.current = Math.max(revision.current, initialVersion);
  }, [initialVersion]);
  return {
    rows,
    setRows,
    list,
    setList,
    tone,
    setTone,
    format,
    setFormat,
    language,
    setLanguage,
    state,
    error,
    flush,
  };
}
