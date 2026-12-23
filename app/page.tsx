import {
  ArrowDown,
  ArrowUpRight,
  Plus,
  ShieldCheck,
  PanelTop,
  Layers,
  CalendarDays,
  Wallet,
} from "lucide-react";
import { PortalArt } from "@/components/portal-art";
import { Motion } from "@/components/landing";
import { SiteHeader } from "@/components/navigation/site-header";
import { SiteFooter } from "@/components/navigation/site-footer";
import { ProjectFeatures } from "@/components/project-features";
import { Preview } from "@/components/preview";
import "./landing.css";
import "./service.css";
import "./about.css";

const steps = [
  [
    "01",
    "Bring the conversation",
    "Paste the client’s words from a chat or email. Include dates, budget and any promises you’ve already made.",
  ],
  [
    "02",
    "See what’s missing",
    "Check what’s confirmed and what needs a question. Select a quote to see exactly where your client mentioned it.",
  ],
  [
    "03",
    "Agree on the work",
    "Send selected questions by link or paste the reply. Check what changed, then print a proposal with your price and payment stages.",
  ],
];
const faq = [
  [
    "Can I try it before signing up?",
    "Yes. Paste a message into the preview to see a brief, a task list and a reply. Create an account when you want to save a project or edit the results.",
  ],
  [
    "What kinds of requests work well?",
    "Try website, app or design requests in English or Hinglish. BriefReady also recognizes common phrases in Hindi, Tamil, Telugu, Marathi and Bengali. You can choose the reply language and edit each question before sharing.",
  ],
  [
    "What happens to my client’s message?",
    "Previews aren’t saved. When you save a project, the message and edits stay in your account until you delete it. Archiving just moves it out of your active list.",
  ],
  [
    "Can I change the suggested work?",
    "Yes. Edit the brief, add tasks or remove questions you plan to ask on a call. You can always see the client’s original message and reset your changes.",
  ],
  [
    "Does BriefReady tell me what to charge?",
    "You set the price. In Proposal, enter your hourly rate and hours. Compare optional work, choose the final fee, then save a PDF with payment milestones and exclusions.",
  ],
  [
    "Will my client see my notes?",
    "Your brief, checklist and rate stay in your account. Anyone with a client link can see the selected questions. The link closes after one submission or seven days. You can close it sooner.",
  ],
];
export default function Home() {
  return (
    <>
      <main id="top">
        <Motion />
        <SiteHeader />
        <section className="portal" aria-label="BriefReady">
          <div className="stage">
            <PortalArt />
            <div className="hero-content">
              <div className="hero-kicker eyebrow">
                <i />
                For freelancers &amp; studios
                <i />
              </div>
              <h1 aria-label="BriefReady">
                <span>Brief</span>
                <span>
                  Ready<b>.</b>
                </span>
              </h1>
              <div className="intro">
                <p>
                  Turn a client message into a project brief, a task list
                  <br className="desktop-break" /> and the questions to ask before you quote.
                </p>
                <div className="actions">
                  <a className="pill primary" href="/workspace/new">
                    Start a review <ArrowUpRight size={19} />
                  </a>
                  <a className="pill projects-link" href="#preview">
                    <PanelTop size={17} />
                    Try it now
                  </a>
                </div>
              </div>
            </div>
            <div className="portal-reveal">
              <div className="reveal-copy">
                <h2>
                  What’s still <em>unclear?</em>
                </h2>
                <p>
                  Find the gaps in your client’s message and turn them into questions you can send before
                  you quote.
                </p>
                <a className="pill primary" href="#preview">
                  Check a message <ArrowDown size={18} />
                </a>
              </div>
              <ul className="reveal-prompts">
                <li>
                  <Layers />
                  <div>
                    <span>Scope</span>What will you deliver?
                  </div>
                </li>
                <li>
                  <CalendarDays />
                  <div>
                    <span>Timeline</span>When does it need to be ready?
                  </div>
                </li>
                <li>
                  <Wallet />
                  <div>
                    <span>Budget</span>What can the client spend?
                  </div>
                </li>
              </ul>
            </div>
            <div className="hero-base eyebrow">
              <a href="#how" className="flex items-center gap-3">
                <span className="down">
                  <ArrowDown size={17} />
                </span>
                How it works
              </a>
              <span className="flex items-center gap-2">
                <ShieldCheck size={16} />
                Private by default
              </span>
            </div>
          </div>
        </section>
        <section id="how" className="statement fold">
          <div className="orbit" aria-hidden="true">
            <svg viewBox="0 0 500 500" fill="none">
              {Array.from({ length: 34 }, (_, i) => (
                <ellipse
                  key={i}
                  cx="250"
                  cy="250"
                  rx={200 - i * 1.4}
                  ry={64 + i * 2.6}
                  transform={"rotate(" + i * 5 + " 250 250)"}
                  stroke={i < 19 ? "#e8913c" : "#6aa4a8"}
                  strokeWidth=".8"
                />
              ))}
            </svg>
          </div>
          <div className="wrap">
            <div className="section-label eyebrow">How it works</div>
            <h2 data-reveal>
              Know what you’re agreeing to <em>before you quote.</em>
            </h2>
            <p className="how-detail" data-reveal>
              Trace each detail back to your client’s words. If a deadline is missing or two messages
              disagree, you’ll see what to ask and why it matters for your quote.
            </p>
            <div className="steps">
              {steps.map(([n, title, desc]) => (
                <div key={n} data-reveal>
                  <span className="numeral">{n}</span>
                  <h3>{title}</h3>
                  <p>{desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
        <Preview />
        <ProjectFeatures />
        <section className="fold" id="faq">
          <div className="wrap faq">
            <div>
              <div className="section-label eyebrow">FAQ</div>
              <h2>
                Good to
                <br />
                know<span className="amber">.</span>
              </h2>
            </div>
            <div>
              {faq.map(([q, a], i) => (
                <details key={q} data-reveal>
                  <summary>
                    <span className="eyebrow amber">0{i + 1}</span>
                    {q}
                    <Plus size={22} />
                  </summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
