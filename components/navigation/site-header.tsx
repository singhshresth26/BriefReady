"use client";

import { sections } from "@/lib/site";

import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { api } from "@/lib/api";
import { Brand } from "../shared";
import { MobileNav } from "../landing";
import { Toasts } from "./toasts";

export function SiteHeader() {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    const cancel = new AbortController();
    function check() {
      api
        .session(cancel.signal)
        .then((result) => setSignedIn(!!result.user))
        .catch(() => {});
    }
    check();
    window.addEventListener("focus", check);
    return () => {
      cancel.abort();
      window.removeEventListener("focus", check);
    };
  }, []);
  return (
    <>
      <header className="sitebar public-nav">
        <Brand />
        <nav className="desktop-nav" aria-label="Main">
          {sections.map(({ href, label }) => (
            <a key={href} href={href}>
              {label}
            </a>
          ))}
        </nav>
        <div className="public-actions">
          {signedIn ? (
            <a className="pill small primary" href="/workspace">
              My projects <ArrowUpRight size={15} />
            </a>
          ) : (
            <>
              <a className="login-link" href="/login">
                Log in
              </a>
              <a className="pill small primary" href="/signup">
                Sign up <ArrowUpRight size={15} />
              </a>
            </>
          )}
          <MobileNav />
        </div>
      </header>
      {signedIn && <Toasts />}
    </>
  );
}
