import Link from "next/link";

export function AccountGenerationEntry() {
  return (
    <aside aria-label="Account generation" className="guest-account-entry">
      <div>
        <p className="guest-account-entry-title">Generate with your provider</p>
        <p>Requires a verified sign-in and your provider key. Guest drafts don’t transfer.</p>
      </div>
      {/* Keep guest edits mounted and do not forward the project URL or input. */}
      <Link className="guest-quiet" href="/studio/generate" prefetch={false} target="_blank" rel="noopener noreferrer">
        Open account generation<span className="sr-only"> (opens in a new tab)</span>
      </Link>
    </aside>
  );
}
