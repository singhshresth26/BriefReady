import { ArrowUp, ArrowUpRight, CodeXml } from "lucide-react";
import { eventName, repository, sections, team } from "@/lib/site";
import { Brand } from "../shared";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <div className="footer-invite" data-reveal>
          <svg
            className="footer-wave"
            aria-hidden="true"
            viewBox="0 0 720 240"
            preserveAspectRatio="none"
            fill="none"
          >
            {Array.from({ length: 32 }, (_, i) => (
              <path
                key={i}
                d={`M0 ${268 - i * 4} C220 ${-100 + i * 9} 395 ${370 - i * 9} 740 ${-70 + i * 4}`}
                stroke="currentColor"
                strokeWidth=".9"
              />
            ))}
          </svg>
          <div>
            <h2>
              Got a client message<span className="amber">?</span>
            </h2>
            <p>Find the questions worth asking before you quote.</p>
          </div>
          <a href="/workspace/new" className="pill primary">
            Start a review <ArrowUpRight size={18} />
          </a>
        </div>
        <div className="footer-grid">
          <div className="footer-about">
            <Brand />
            <p>Turn client conversations into clear project briefs, agreed tasks and proposals.</p>
            <a className="repo-link" href={repository} target="_blank" rel="noopener noreferrer">
              <CodeXml size={18} /> View on GitHub <ArrowUpRight size={15} />
            </a>
          </div>
          <nav aria-label="Explore BriefReady">
            <h3>Explore</h3>
            {sections
              .filter((item) => item.href !== "#team")
              .map(({ href, label }) => (
                <a key={href} href={href}>
                  {label}
                </a>
              ))}
            <a href="/workspace">Open workspace</a>
          </nav>
          <section className="footer-team" id="team" aria-labelledby="team-title">
            <h3 id="team-title">{team.name}</h3>
            <ul>
              {team.members.map((name) => (
                <li key={name}>
                  <span aria-hidden="true" className="team-initials">
                    {name
                      .split(" ")
                      .map((part) => part[0])
                      .join("")}
                  </span>
                  {name}
                </li>
              ))}
            </ul>
          </section>
        </div>
        <div className="footer-bottom">
          <span>
            © {new Date().getFullYear()} BriefReady · {team.name}
          </span>
          <span>Built for {eventName}</span>
          <a href="#top">
            Back to top <ArrowUp size={15} />
          </a>
        </div>
      </div>
    </footer>
  );
}
