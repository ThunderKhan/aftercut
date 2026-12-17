import { KitOutline } from "@/browser/kit-outline";

export default function Home() {
  return (
    <div className="foundation-shell">
      <header className="flex items-center justify-between">
        <span className="wordmark">
          <svg aria-hidden="true" width="27" height="25" viewBox="0 0 27 25">
            <path fill="var(--action)" d="M10 1h7L8 24H1zM19 1h7l-9 23h-7z" />
          </svg>
          Aftercut
        </span>
        <span className="note">Studio preview</span>
      </header>
      <main>
        <h1>The film is finished.<br />The work isn’t<span>.</span></h1>
        <p className="intro">
          Aftercut is a release workspace in development for filmmakers, musicians and studios.
        </p>
        <KitOutline />
      </main>
      <footer className="flex items-center justify-between">
        <span>Open source · MIT</span>
        <a href="https://github.com/ThunderKhan/aftercut">View on GitHub <span aria-hidden="true">↗</span></a>
      </footer>
    </div>
  );
}
