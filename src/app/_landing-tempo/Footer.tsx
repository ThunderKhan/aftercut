import Link from "next/link";

import { LandingAccessLink } from "../_access/access-navigation";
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
        <LandingAccessLink className="btn light" href="/signup">Sign up</LandingAccessLink>
        <nav className="landing-footer-links" aria-label="Footer">
          {links.map(([label, href]) => href === "/login"
            ? <LandingAccessLink key={href} href={href}>{label}</LandingAccessLink>
            : <Link key={href} href={href} prefetch={false}>{label}</Link>)}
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
