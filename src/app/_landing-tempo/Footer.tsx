import Link from "next/link";

import { ArrowUpRight } from "./icons";
import "./landing-navigation.css";

const links = [
  ["Guest preview", "/#guest-preview"],
  ["Docs", "/docs"],
  ["Privacy", "/docs#privacy"],
  ["Log in", "/login"],
] as const;

export function Footer() {
  return (
    <footer className="landing-footer">
      <section className="wrap landing-footer-content">
        <h2>Ready to release?</h2>
        <Link className="btn" href="/studio/new" prefetch={false}>
          Open Studio <ArrowUpRight size={18} />
        </Link>
        <nav className="landing-footer-links" aria-label="Footer">
          {links.map(([label, href]) => (
            <Link key={href} href={href} prefetch={false}>{label}</Link>
          ))}
        </nav>
      </section>
      <span className="landing-footer-display-frame">
        <span className="landing-footer-display" aria-hidden="true">Aftercut.</span>
      </span>
    </footer>
  );
}
