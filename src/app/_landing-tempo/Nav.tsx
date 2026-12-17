import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "./icons";
import "./landing-navigation.css";

export function Logo(){return <Link href="/" className="wordmark" aria-label="Aftercut home"><Image src="/landing-tempo/aftercut-icon.svg" alt="" width={32} height={32} />Aftercut</Link>}

export function Nav() {
  return (
    <header className="top landing-nav">
      <Logo />
      <nav aria-label="Main">
        <Link href="/#guest-preview" prefetch={false}>How it works</Link>
        <Link href="/docs" prefetch={false}>Docs</Link>
      </nav>
      <div className="top-actions">
        <Link className="landing-nav-login" href="/login" prefetch={false}>Log in</Link>
        <Link className="btn landing-nav-cta" href="/studio/new" prefetch={false}>
          Open Studio <ArrowUpRight size={17} />
        </Link>
      </div>
    </header>
  );
}
