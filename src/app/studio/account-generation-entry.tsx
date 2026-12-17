import Link from "next/link";

export function AccountGenerationEntry() {
  return (
    <aside aria-label="Account Studio" className="guest-account-entry">
      <div>
        <p className="guest-account-entry-title">Account Studio</p>
        <p>Check your account’s saved drafts or generate with your provider. Your guest drafts stay in this browser.</p>
      </div>
      {/* Keep guest edits mounted and do not forward the project URL or input. */}
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <Link className="guest-text-link" href="/studio/account" prefetch={false} target="_blank" rel="noopener noreferrer">
          Account projects<span className="sr-only"> (opens in a new tab)</span>
        </Link>
        <Link className="guest-quiet" href="/studio/generate" prefetch={false} target="_blank" rel="noopener noreferrer">
          Open account generation<span className="sr-only"> (opens in a new tab)</span>
        </Link>
      </span>
    </aside>
  );
}
