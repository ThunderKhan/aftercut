# Private Studio avatar review

**Not enabled.** Profile still shows its validated Google image or local fallback. The custom avatar route returns a private 404 until a separately qualified storage gateway and verified Studio session adapter are bound. These files did not create a bucket, run hosted SQL, call Supabase Auth, or change any user or existing avatar.

## Request and storage boundary

1. The existing avatar cropper decodes a PNG/JPEG on the device, center crops to at most 256 × 256, and emits a new PNG. A future client must show a local preview and send the prepared PNG only on explicit Save. Never send the source file, filename or metadata.
2. The HTTP boundary accepts only a same-origin, revalidated Studio account. It accepts no owner or object path from the client. PUT requires the current revision and at most a 300 KiB square prepared PNG. Sharp 0.35.6 fully decodes the bounded raster and creates a new sRGB PNG with no source metadata. GET returns only the active authenticated account's image with no cache, no signed URL, and a same-origin resource policy. No bytes means fallback; DELETE uses a revision to prevent stale changes.
3. Use an empty private bucket named **aftercut-private-avatars**, with MIME types restricted to PNG, size limited to 307,200 bytes, and no public or signing access. Create and remove objects with the Storage API, never by editing storage schema rows. The review SQL adds a restrictive policy so a separate permissive policy cannot expose the bucket to ordinary API roles. Do not loosen that policy to make browser uploads work: doing so would bypass server validation.
4. After confirming the exact account and session, the gateway mints a fresh immutable candidate ID. Reserve and journal it, upload using that owner’s fixed path, and commit by compare-and-set only after confirming upload. A read serves only the committed pointer. An unknown response is not a rollback: leave the reservation until reconciliation confirms whether to commit or abandon. There are no automatic retries or unsafe deletes.
5. Removal first revokes the active pointer and records a new tombstone revision, so subsequent reads fall back immediately. A trusted cleanup process deletes only the exact retired object and acknowledges it after confirmed absence. Other accounts, guest drafts, sign-in identities and provider keys are untouched. Do not promise immediate physical eviction from backups.

## Remaining gate

Authorize a dedicated isolated Supabase project and least-privilege server storage transport. Qualify its trusted session adapter, exact bucket policy, absence of shared secrets or public URLs, durable operation journal and cleanup worker across interruption. Exercise two disposable accounts and revoke-before-cleanup on that environment before wiring the browser or making the feature live. The SQL is an offline review artifact, not a hosted migration or a production acceptance record. No avatar bytes or pointer are stored in Supabase Auth metadata.

Official references: [private bucket rules](https://supabase.com/docs/guides/storage/buckets/fundamentals), [Storage access control](https://supabase.com/docs/guides/storage/security/access-control), [Storage schema restrictions](https://supabase.com/docs/guides/storage/schema/design), and [Sharp decoder safety](https://sharp.pixelplumbing.com/security/).
