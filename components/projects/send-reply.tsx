import { Mail, MessageCircle } from "lucide-react";
import { replyParts, type ReplyLanguage } from "@/lib/reply-language";

export function SendReply({
  text,
  link,
  title,
  language,
}: {
  text: string;
  link: { url: string; until?: string };
  title: string;
  language: ReplyLanguage;
}) {
  if (!text) return null;
  const active = link.until && Date.parse(link.until) > Date.now();
  const url = active ? link.url : "";
  const parts = replyParts(language, "Email");
  const body =
    text.replace(/^Subject — [^\n]+\n+/, "") +
    (url ? "\n\n" + (parts?.link ?? "Answer here") + " · " + url : "");
  const query = encodeURIComponent(body);
  return (
    <div className="send-reply">
      <div className="actions">
        <a className="text-btn" target="_blank" rel="noreferrer" href={"https://wa.me/?text=" + query}>
          <MessageCircle size={16} />
          Open in WhatsApp
        </a>
        <a
          className="text-btn"
          href={
            "mailto:?subject=" +
            encodeURIComponent(title + " — " + (parts?.subject ?? "Project details and next steps")) +
            "&body=" +
            query
          }
        >
          <Mail size={16} />
          Open in email
        </a>
      </div>
      <p className="hint">
        {url
          ? "Both drafts include your question link."
          : active
            ? "To include a link in the draft, replace the previous link first."
            : "Review your draft before sending."}
      </p>
    </div>
  );
}
