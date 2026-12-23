"use client";
import { useState, useEffect, useRef } from "react";
import Modal from "./modal";
import { ImportBrief } from "./import-brief";
import { Mic } from "lucide-react";
import { cleanThread } from "@/lib/intake";
type Recognition = {
  lang: string;
  start: () => void;
  abort: () => void;
  onresult: (e: { results: { transcript: string }[][] }) => void;
  onend: () => void;
  onerror: () => void;
};
type Voice = new () => Recognition;
function speech() {
  const root = window as Window & { SpeechRecognition?: Voice; webkitSpeechRecognition?: Voice };
  return root.SpeechRecognition || root.webkitSpeechRecognition;
}
export function IntakeTools({
  text,
  set,
  target,
}: {
  text: string;
  set: (s: string) => void;
  target: string;
}) {
  const info = cleanThread(text);
  const [enabled, enable] = useState(false);
  const [listening, listen] = useState(false);
  const [error, fail] = useState("");
  const [old, undo] = useState("");
  const current = useRef<Recognition | null>(null);
  useEffect(() => {
    enable(!!speech());
    return () => current.current?.abort();
  }, []);
  const [confirmVoice, ask] = useState(false);
  function dictate() {
    ask(false);
    const Voice = speech();
    if (!Voice) return;
    const recognition = new Voice();
    current.current = recognition;
    recognition.lang = "en-IN";
    fail("");
    recognition.onresult = (e) => set((text + " " + e.results[0][0].transcript).trim());
    recognition.onend = () => listen(false);
    recognition.onerror = () => {
      fail("Couldn’t hear that. Check your microphone or type the message.");
      listen(false);
    };
    try {
      recognition.start();
      listen(true);
    } catch {
      fail("Dictation is unavailable in this browser.");
    }
  }
  return (
    <>
      {confirmVoice && (
        <Modal icon={Mic} title="Start dictation?" close={() => ask(false)}>
          <p>Your browser may send audio to its speech service to turn your voice into text.</p>
          <div className="actions justify-end mt-6">
            <button type="button" className="pill small" onClick={() => ask(false)}>
              Cancel
            </button>
            <button type="button" className="pill small primary" onClick={dictate}>
              Start dictation
            </button>
          </div>
        </Modal>
      )}
      <div className="intake-tools">
        <ImportBrief text={text} target={target} append={set} />
        {enabled && (
          <button type="button" onClick={() => (listening ? current.current?.abort() : ask(true))}>
            <Mic size={14} />
            {listening ? "Stop listening" : "Dictate"}
          </button>
        )}
        {info.names.length > 0 && (
          <label>
            Your name in chat{" "}
            <select
              defaultValue=""
              onChange={(e) => {
                undo(text);
                set(cleanThread(text, e.target.value).text);
              }}
            >
              <option value="">Choose sender to omit</option>
              {info.names.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        )}
        {info.text !== text && !!text.trim() && (
          <button
            type="button"
            onClick={() => {
              undo(text);
              set(info.text);
            }}
          >
            Review cleaned text
          </button>
        )}
        {old && (
          <button
            type="button"
            onClick={() => {
              set(old);
              undo("");
            }}
          >
            Undo cleanup
          </button>
        )}
        {info.removed > 0 && (
          <span>
            Chat labels, quoted replies and messages marked as yours are left out of the review.
          </span>
        )}
        {error && <span role="alert">{error}</span>}
      </div>
    </>
  );
}
