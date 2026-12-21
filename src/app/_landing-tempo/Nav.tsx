"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LandingAccessLink } from "../_access/access-navigation";
import { X } from "./icons";
import "./landing-navigation.css";

export function Nav({ publicSignup }: { publicSignup: boolean }) {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    if (!publicSignup) return;
    let pending: AbortController | undefined;
    function refresh() {
      pending?.abort();
      pending = new AbortController();
      const { signal } = pending;
      fetch("/auth/session-status", { cache: "no-store", signal })
        .then(response => response.ok ? response.json() : null)
        .then(status => {
          if (!signal.aborted) setSignedIn(status?.signedIn === true && status.access === "studio");
        })
        .catch(() => { if (!signal.aborted) setSignedIn(false); });
    }
    refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      pending?.abort();
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, [publicSignup]);

  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Node && !header.current?.contains(event.target)) setOpen(false);
    }
    const desktop = matchMedia("(min-width: 48rem)");
    const close = () => setOpen(false);
    desktop.addEventListener("change", close);
    document.addEventListener("pointerdown", dismiss);
    return () => {
      desktop.removeEventListener("change", close);
      document.removeEventListener("pointerdown", dismiss);
    };
  }, [open]);

  return (
    <header className="landing-nav" ref={header} data-public-signup={publicSignup || undefined}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
      onKeyDown={event => {
        if (open && event.key === "Escape") {
          event.preventDefault();
          setOpen(false);
          toggle.current?.focus();
        }
      }}>
      <div className="nav-inner">
        <Link href="/" className="wordmark" aria-label="Aftercut home" onClick={() => setOpen(false)}>
          <Image src="/landing-tempo/aftercut-icon.svg" alt="" width={36} height={36} />Aftercut
        </Link>
        <button className="nav-toggle" ref={toggle} type="button" aria-controls="landing-menu" aria-expanded={open}
          aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen(!open)}>
          {open ? <X size={22} /> : (
            <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true">
              <path d="M2 7h18M2 15h18" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
            </svg>
          )}
        </button>
        <nav id="landing-menu" data-open={open} aria-label="Main" onClick={() => setOpen(false)}>
          <a href="#guest-preview" onClick={event => {
            if (open && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
              document.getElementById("guest-preview")?.focus({ preventScroll: true });
            }
          }}>How it works</a>
          <Link href="/docs" prefetch={false}>Docs</Link>
          {!publicSignup && <LandingAccessLink href="/login" className="mobile-login">Log in</LandingAccessLink>}
        </nav>
        <div className="top-actions">
          {!signedIn && <LandingAccessLink className="landing-nav-login" href="/login">Log in</LandingAccessLink>}
          {publicSignup && !signedIn
            ? <LandingAccessLink className="btn" href="/signup">Sign up</LandingAccessLink>
            : <Link className="btn" href="/studio" prefetch={false}>Open Studio</Link>}
        </div>
      </div>
    </header>
  );
}
