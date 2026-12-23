"use client";

import { sections } from "@/lib/site";

import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Menu, X, MoveHorizontal } from "lucide-react";
import { projectStatus, type ProjectSummary } from "@/lib/projects";

export function MobileNav() {
  const [open, toggle] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: Event) => {
      if (event.target instanceof Node && !menu.current?.contains(event.target)) toggle(false);
    };
    const desktop = matchMedia("(min-width: 901px)");
    const close = () => toggle(false);
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    desktop.addEventListener("change", close);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
      desktop.removeEventListener("change", close);
    };
  }, [open]);
  return (
    <div
      ref={menu}
      className="mobile-nav"
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          toggle(false);
          trigger.current?.focus();
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        aria-label="Menu"
        aria-expanded={open}
        aria-controls={open ? "mobile-links" : undefined}
        onClick={() => toggle(!open)}
      >
        {open ? <X /> : <Menu />}
      </button>
      {open && (
        <nav id="mobile-links" aria-label="Mobile" onClick={() => toggle(false)}>
          {sections.map(({ href, label }) => (
            <a key={href} href={href}>
              {label}
            </a>
          ))}
        </nav>
      )}
    </div>
  );
}

export function Motion() {
  useLayoutEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const portal = document.querySelector<HTMLElement>(".portal")!;
    const root = document.documentElement;
    const orbit = document.querySelector<HTMLElement>(".orbit")!;
    const intro = portal.querySelector<HTMLElement>(".hero-content")!;
    const reveal = portal.querySelector<HTMLElement>(".portal-reveal")!;
    let observer: IntersectionObserver | undefined;
    let raf = 0;
    const render = () => {
      raf = 0;
      const track = portal.getBoundingClientRect();
      const p = Math.min(
        1,
        Math.max(0, (-track.top * 1.6) / (track.height - portal.firstElementChild!.clientHeight)),
      );
      portal.style.setProperty("--p", String(p));
      intro.inert = p > 0.33;
      reveal.inert = p < 0.72;
      const drift = Math.max(0, Math.min(1, 1 - track.bottom / innerHeight / 2));
      orbit.style.transform = "translateY(" + drift * -70 + "px) rotate(" + drift * 55 + "deg)";
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(render);
    };
    const clear = () => {
      observer?.disconnect();
      cancelAnimationFrame(raf);
      raf = 0;
      removeEventListener("scroll", schedule);
      removeEventListener("resize", schedule);
      root.classList.remove("motion");
      portal.style.removeProperty("--p");
      intro.inert = false;
      reveal.inert = false;
      orbit.style.removeProperty("transform");
    };
    function configure() {
      clear();
      if (media.matches) return;
      root.classList.add("motion");
      render();
      addEventListener("scroll", schedule, { passive: true });
      addEventListener("resize", schedule);
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries)
            if (entry.isIntersecting) {
              entry.target.classList.add("seen");
              observer?.unobserve(entry.target);
            }
        },
        { threshold: 0.08 },
      );
      document.querySelectorAll("[data-reveal]").forEach((el) => observer!.observe(el));
    }
    configure();
    media.addEventListener("change", configure);
    return () => {
      clear();
      media.removeEventListener("change", configure);
    };
  }, []);
  return null;
}

export function Deck({ projects }: { projects: ProjectSummary[] }) {
  const [index, setIndex] = useState(0);
  const [drag, setDrag] = useState<number | null>(null);
  const [fly, setFly] = useState(0);
  const start = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const current = projects[index];
  function advance(direction: number, to?: number) {
    if (fly || projects.length < 2) return;
    start.current = null;
    setDrag(null);
    setFly(direction);
    timer.current = setTimeout(
      () => {
        setIndex(to ?? (index + direction + projects.length) % projects.length);
        setFly(0);
      },
      matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 310,
    );
  }
  function end(e: PointerEvent<HTMLDivElement>) {
    if (start.current === null) return;
    const dx = e.clientX - start.current;
    if (Math.abs(dx) > e.currentTarget.clientWidth / 10) advance(dx < 0 ? 1 : -1);
    start.current = null;
    setDrag(null);
  }
  return (
    <div className="deck-section">
      <div>
        <div className="section-label eyebrow">Recent projects</div>
        <h2>
          Pick up where
          <br />
          you left off<span className="amber">.</span>
        </h2>
        <p>Browse your recent projects or open a review to continue editing.</p>
        <div className="actions">
          <a href={"/workspace/" + current.id} className="pill primary">
            Open project <ArrowUpRight size={18} />
          </a>
          <button
            className="circle"
            disabled={projects.length < 2}
            aria-label="Previous project"
            onClick={() => advance(-1)}
          >
            <ArrowLeft />
          </button>
          <button
            className="circle"
            disabled={projects.length < 2}
            aria-label="Next project"
            onClick={() => advance(1)}
          >
            <ArrowRight />
          </button>
        </div>
      </div>
      <div className="deck-side">
        <div
          className="deck"
          tabIndex={0}
          role="group"
          aria-label="Projects. Use left and right arrows."
          onKeyDown={(e) => {
            if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
              e.preventDefault();
              advance(e.key === "ArrowRight" ? 1 : -1);
            }
          }}
          onPointerDown={(e) => {
            if (fly || !e.isPrimary || e.button !== 0) return;
            start.current = e.clientX;
            e.currentTarget.setPointerCapture(e.pointerId);
            setDrag(0);
          }}
          onPointerMove={(e) => {
            if (start.current !== null && e.isPrimary) setDrag(e.clientX - start.current);
          }}
          onPointerUp={end}
          onPointerCancel={() => {
            start.current = null;
            setDrag(null);
          }}
        >
          {projects.map((project, i) => {
            const n = (i - index + projects.length) % projects.length;
            if (n > 3) return null;
            const transform = n
              ? "translate(" +
                n * 3 +
                "%," +
                n * -3 +
                "%) rotate(" +
                n * 5 +
                "deg) scale(" +
                (1 - n * 0.035) +
                ")"
              : fly
                ? "translate(" + fly * -124 + "%,-12%) rotate(" + fly * -22 + "deg)"
                : drag !== null
                  ? "translateX(" + drag + "px) rotate(" + drag * 0.045 + "deg) scale(1.02)"
                  : "rotate(-3deg)";
            return (
              <article
                className={"sleeve cover-" + (i % 3)}
                key={project.id}
                aria-hidden={n !== 0}
                style={{
                  transform,
                  zIndex: projects.length - n,
                  opacity: !n && fly ? 0 : 1,
                  transition: (!n && drag !== null) || n === projects.length - 1 ? "none" : undefined,
                }}
              >
                <div className="eyebrow flex justify-between">
                  <span>BR — {String(i + 1).padStart(2, "0")}</span>
                  <span>{projectStatus(project.state)}</span>
                </div>
                <h3>{project.title}</h3>
                <p>
                  {project.client || "Personal project"} · {project.done} / {project.tasks} tasks
                  complete
                </p>
              </article>
            );
          })}
        </div>
        <div className="deck-line eyebrow">
          <span className="flex items-center gap-2">
            <MoveHorizontal size={16} /> {projects.length > 1 ? "Drag to flip" : "Project"}
          </span>
          <span className="sr-only" aria-live="polite">
            {current.title}
          </span>
          <div className="flex flex-wrap">
            {projects.map((s, i) => (
              <button
                aria-label={s.title}
                aria-current={i === index}
                key={s.id}
                onClick={() => {
                  if (index !== i) advance(i < index ? -1 : 1, i);
                }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
