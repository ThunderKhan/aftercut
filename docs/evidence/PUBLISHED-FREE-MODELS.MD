# Reviewed published free tier candidates (Groq and Gemini)

Optional local operator evidence, separate from live provider grants. Do not use this file to enable generation or as evidence that a specific account is free. It is not AC-003.

On the already configured local owner server, set `AFTERCUT_PUBLISHED_FREE_MODELS_DIR` to the canonical absolute path of a trusted POSIX directory outside the repository. Use the server's operating-system user as owner, mode 0700, and no symlink components. Install a single regular, owner-only (0600) file named `published-free-models.v1.json` with no additional hard links. Set the directory configuration once; later file updates need neither a build nor a process restart. Review refresh reopens the file, rather than retaining a stale snapshot. This is not a Vercel persistence or deployment design.

For each exact model, independently review the current official pricing and quota docs for the published free standard text tier. Record a UTC review timestamp and an expiry at most 24 hours later. Use an atomic same-directory replacement (write a new owner-only regular file, then rename over the old one), never edit in-place. Use one trusted operator/writer; this is not designed to resist another process with the same OS user. Bad, expired, missing, oversized and ambiguous evidence fails closed. Re-review rather than just advancing timestamps. The server does not scrape or fetch the evidence URLs. Do not put account details or secrets in this file.

Illustrative expired example only; do not copy it as verified evidence:

```json
{
  "schemaVersion": 1,
  "reviewedAt": "2000-01-01T00:00:00Z",
  "expiresAt": "2000-01-01T01:00:00Z",
  "tier": "published-free-text",
  "entries": [
    {
      "provider": "groq",
      "model": "replace-with-reviewed-exact-id",
      "pricingSource": "https://console.groq.com/docs/models",
      "quotaSource": "https://console.groq.com/docs/rate-limits"
    },
    {
      "provider": "google",
      "model": "replace-with-reviewed-exact-id",
      "pricingSource": "https://aistudio.google.com/docs/pricing",
      "quotaSource": "https://aistudio.google.com/docs/rate-limits"
    }
  ]
}
```

Studio intersects the reviewed rows only with the current catalog seen using the existing exact-grant owner's approved saved key. For Gemini, the API resource prefix `models/` is not part of the manifest ID. Newly found models appear as “Published free tier, not verified for your account.” They are not selectable. A published tier does not establish structured-output compatibility, the account's real entitlement, privacy policy, quota, ongoing zero cost, or the existing exact generation grant. OpenRouter uses its separate catalog/endpoint path.
