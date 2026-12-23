import { Brand } from "@/components/shared";
export default function NotFound() {
  return (
    <main className="loading-page recovery">
      <header className="sitebar">
        <Brand />
      </header>
      <div className="eyebrow section-label">Page not found</div>
      <h1>
        That link doesn’t work<span className="amber">.</span>
      </h1>
      <p>Check the address or find your project in your account.</p>
      <div className="actions">
        <a href="/workspace" className="pill primary">
          My projects
        </a>
        <a href="/" className="pill">
          Back home
        </a>
      </div>
    </main>
  );
}
