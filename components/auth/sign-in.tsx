"use client";

import { useState } from "react";
import { ArrowRight, Eye, EyeOff, LockKeyhole } from "lucide-react";
import { Pending } from "../loading";
import { api, describe } from "@/lib/api";
import type { Account } from "@/lib/projects";

export default function SignIn({
  onSuccess,
  initialRegister = false,
  standalone = false,
}: {
  onSuccess: (account: Account) => void;
  initialRegister?: boolean;
  standalone?: boolean;
}) {
  const [register, setRegister] = useState(initialRegister);
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className={"compose auth-page " + (register ? "register" : "login")}>
      <div className="auth-art" aria-hidden="true">
        {Array.from({ length: 21 }, (_, i) => (
          <span
            key={i}
            style={{
              transform: "translate(" + i * 3 + "px," + i * -5 + "px) rotate(" + (i - 10) * 3 + "deg)",
            }}
          />
        ))}
      </div>
      <div className="compose-left">
        <div className="section-label eyebrow">Your workspace</div>
        <h1>
          {register ? "Start your first brief" : "Welcome back"}
          <span className="amber">.</span>
        </h1>
        <p>
          Keep your client requests, project briefs and follow-up questions together. Return anytime to
          finish a review.
        </p>
      </div>
      <form
        className="compose-right form-stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          const data = new FormData(e.currentTarget);
          setBusy(true);
          setError("");
          try {
            const { user } = await api.authenticate({
              email: String(data.get("email")),
              password: String(data.get("password")),
              ...(register ? { name: String(data.get("name")) } : {}),
            });
            onSuccess(user);
          } catch (err) {
            setError(describe(err));
            setBusy(false);
          }
        }}
      >
        <h2>{register ? "Create account" : "Sign in"}</h2>
        {register && (
          <label>
            Your name
            <input name="name" required maxLength={70} autoComplete="name" placeholder="Full name" />
          </label>
        )}
        <label>
          Email address
          <input
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            placeholder="Your email address"
          />
        </label>
        <div>
          <label htmlFor="password">Password</label>
          <div className="password-field">
            <input
              name="password"
              id="password"
              type={visible ? "text" : "password"}
              required
              minLength={12}
              maxLength={128}
              autoComplete={register ? "new-password" : "current-password"}
              placeholder={register ? "At least 12 characters" : "Your password"}
            />
            <button
              type="button"
              className="icon"
              aria-label={visible ? "Hide password" : "Show password"}
              onClick={() => setVisible(!visible)}
            >
              {visible ? <EyeOff /> : <Eye />}
            </button>
          </div>
          {register && <small>Use at least 12 characters.</small>}
        </div>
        {error && (
          <p className="amber" role="alert">
            {error}
          </p>
        )}
        <button className="pill primary" disabled={busy} aria-busy={busy}>
          {busy ? (
            <Pending label={register ? "Creating account" : "Signing in"} />
          ) : (
            <>
              {register ? "Create account" : "Sign in"} <ArrowRight size={17} />
            </>
          )}
        </button>
        <p className="auth-switch">
          {register ? "Already have an account?" : "New to BriefReady?"}{" "}
          {standalone ? (
            <a className="amber" href={register ? "/login" : "/signup"}>
              {register ? "Log in" : "Sign up"}
            </a>
          ) : (
            <button
              type="button"
              className="amber"
              disabled={busy}
              onClick={() => {
                setRegister(!register);
                setError("");
                setVisible(false);
              }}
            >
              {register ? "Sign in" : "Create account"}
            </button>
          )}
        </p>
        <small className="flex gap-2 items-center">
          <LockKeyhole size={13} />
          Your projects are private to your account.
        </small>
      </form>
    </div>
  );
}
