"use client";

import type { MouseEventHandler } from "react";

export function Brand({ onClick }: { onClick?: MouseEventHandler<HTMLAnchorElement> }) {
  return (
    <a className="brand flex items-center" href="/" onClick={onClick} aria-label="BriefReady home">
      <svg viewBox="0 0 32 29" fill="currentColor" width="32" height="29" aria-hidden="true">
        <path d="M1 8 20 1l11 5-19 7zm0 7 6-2 5 2 13-5 6 3-19 7zm0 7 6-2 5 2 13-5 6 3-19 7z" />
      </svg>
      <span>
        BriefReady<span className="amber">.</span>
      </span>
    </a>
  );
}
