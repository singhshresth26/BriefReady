"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import SignIn from "./sign-in";
import { Brand } from "../shared";
import { LoadingPage } from "../loading";
import { Breadcrumbs } from "../navigation/breadcrumbs";
import "@/app/workspace/workspace.css";
import "@/app/workspace/projects.css";
import "@/app/workspace/product.css";

export default function AccountPage({ register = false }: { register?: boolean }) {
  const [checking, setChecking] = useState(true);
  useEffect(() => {
    const cancel = new AbortController();
    api
      .session(cancel.signal)
      .then((s) => {
        if (s.user) location.replace("/workspace");
        else setChecking(false);
      })
      .catch(() => {
        if (!cancel.signal.aborted) setChecking(false);
      });
    return () => cancel.abort();
  }, []);
  return (
    <main className="workspace">
      <header className="sitebar">
        <Brand />
        <a className="pill small" href={register ? "/login" : "/signup"}>
          {register ? "Log in" : "Sign up"}
        </a>
      </header>
      {checking ? (
        <LoadingPage label="Opening BriefReady" />
      ) : (
        <>
          <div className="account-crumb">
            <Breadcrumbs account={register ? "Sign up" : "Log in"} />
          </div>
          <SignIn
            standalone
            initialRegister={register}
            onSuccess={() => location.replace("/workspace")}
          />
        </>
      )}
    </main>
  );
}
