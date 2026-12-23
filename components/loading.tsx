import { Layers3, LoaderCircle } from "lucide-react";

export function Pending({ label, announce = true }: { label: string; announce?: boolean }) {
  return (
    <span className="pending-label" role={announce ? "status" : undefined}>
      <LoaderCircle aria-hidden="true" size={15} className="animate-spin" /> {label}…
    </span>
  );
}

export function LoadingPage({ label = "Opening BriefReady" }: { label?: string }) {
  return (
    <div className="loading-page" role="status">
      <div className="loading-mark" aria-hidden="true">
        <svg viewBox="0 0 64 62" fill="currentColor">
          {[0, 1, 2].map((i) => (
            <g key={i} transform={"translate(0 " + (i * 14 + 4) + ")"}>
              <path
                d={i === 0 ? "M3 17 40 3 61 12 24 26Z" : "M3 17 15 12 24 16 50 7 61 12 24 26Z"}
                style={{ animationDelay: i * 140 + "ms" }}
              />
            </g>
          ))}
        </svg>
      </div>
      <div className="loading-title">
        BriefReady<span className="amber">.</span>
      </div>
      <p>{label}…</p>
      <div className="loading-line" aria-hidden="true" />
    </div>
  );
}

export function Skeleton({ type }: { type: "list" | "review" | "preview" | "search" }) {
  const description = {
    list: "Loading your projects",
    review: "Opening your review",
    preview: "Preparing your preview",
    search: "Searching projects",
  };
  return (
    <div role="status" className={"skeleton skeleton-" + type}>
      <span className="skeleton-label">
        <LoaderCircle aria-hidden="true" size={15} className="animate-spin" />
        {description[type]}…
      </span>
      {type === "review" && (
        <div aria-hidden="true" className="skeleton-title">
          <i />
          <i />
          <i />
        </div>
      )}
      <div className="skeleton-body" aria-hidden="true">
        {type === "review" && (
          <div className="skeleton-original">
            <i />
            <i />
            <i />
            <i />
            <i />
          </div>
        )}
        <div>
          {Array.from({ length: type === "list" ? 5 : 3 }, (_, i) => (
            <div className="sk-row" key={i}>
              {type === "list" && <i className="sk-icon" />}
              <div>
                <i />
                <i />
              </div>
              {type === "list" && (
                <>
                  <i />
                  <i />
                  <i />
                </>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ReviewProgress({ draft }: { draft: boolean }) {
  return (
    <div className="review-progress" role="status">
      <div>
        <Layers3 aria-hidden="true" />
        <h2>
          {draft ? "Saving your draft" : "Reading your message"}
          <span className="amber">.</span>
        </h2>
        <p>
          {draft
            ? "You can pick up where you left off."
            : "Putting the agreed work and follow-up questions together."}
        </p>
        <div className="loading-line" aria-hidden="true" />
      </div>
    </div>
  );
}
