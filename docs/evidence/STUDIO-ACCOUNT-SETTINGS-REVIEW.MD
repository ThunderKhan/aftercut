# Studio account and Settings boundaries

The Account page in Settings uses the verified ordinary Studio session. It can
save **First name** and **Last name** and reveal a user's own masked email on
request. Those names are display-only Auth metadata, not permissions. A Google
photo is used only when the verified Google identity supplies a supported HTTPS
avatar source; otherwise the local person icon remains.

| Requested control | What this review supports | What is still required |
|---|---|---|
| Change sign-in email | Private, read-only display with an explicit reveal. | A dedicated verified change flow with recent-user verification, approved confirmation delivery, callbacks on allowlisted URLs, and tests that prevent unintended identity linking. The signup callback is not an email-change callback. |
| Change or upload an avatar | Safe existing Google photo or local fallback. | A private per-account upload/read policy, file validation and normalization, and tested replacement/deletion. There is no configured upload store for the ordinary Studio account. |
| Change or reset a password | Existing verified email/password signup and sign-in are unchanged; no reset or change controls are displayed. | Provider-aware reauthentication and a separate, validated password-change/recovery flow, including qualified delivery when needed. An OAuth-only login is not treated as having a local password. |
| Add, replace or remove a provider key | A qualified owner can use **Settings → Provider keys** or the existing **Model setup** entry. The guarded form reports configured providers and saved status without returning the key. A supported owner preview can use a one-request key where explicitly offered. | Ordinary verified Google/password sign-in does not enable the owner vault or model permits. The default stays off. The owner path needs separately approved MFA, the dedicated encrypted vault and reviewed provider IDs. A saved key is not evidence that a model can be called; the existing model access and explicit Send checks stay separate. |

For the existing supported path, see [local owner provisioning](../LOCAL-OWNER-SETUP.MD#4-provision-only-the-storage-you-need)
and the [owner BYOK preview](../BYOK-OWNER-PREVIEW.MD). The Studio UI does not
provision vaults, add entitlements, send email, or call a model on opening this
page. Browser drafts and owner-only Profile/MFA/cloud actions do not become part
of the ordinary account.
