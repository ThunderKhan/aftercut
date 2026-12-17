import Link from "next/link";

import { FooterShader } from "./FooterShader";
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
        <Link className="btn light" href="/signup" prefetch={false}>
          Sign up
        </Link>
        <nav className="landing-footer-links" aria-label="Footer">
          {links.map(([label, href]) => (
            <Link key={href} href={href} prefetch={false}>{label}</Link>
          ))}
        </nav>
      </section>
      <span className="landing-footer-display-frame">
        <FooterShader />
        <span className="landing-footer-display" aria-hidden="true">
          {Array.from("Aftercut.", (letter, index) => (
            <span className="landing-footer-letter" key={index}><span>{letter}</span></span>
          ))}
        </span>
      </span>
    </footer>
  );
}
