"use client";
import { Brand } from "@/components/shared";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="loading-page recovery">
      <header className="sitebar">
        <Brand />
      </header>
      <h1>
        We couldn’t open this page<span className="amber">.</span>
      </h1>
      <p>Try again or return to your projects.</p>
      <div className="actions">
        <button type="button" className="pill primary" onClick={reset}>
          Try again
        </button>
        <a href="/workspace" className="pill">
          My projects
        </a>
      </div>
    </main>
  );
}
