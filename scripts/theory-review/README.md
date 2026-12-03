# 이론눈판정

Request 7379793566. Static shell: `/work/judge/theory.html`.
The separate `theory-judge` Edge Function validates the existing reviewer HMAC token before reading any metadata or PDF. Its own authentication is why platform `verify_jwt` is false. Do not remove the handler authentication.

The `theory-review-1203` bucket must remain private. Its restrictive storage policy denies direct anon/authenticated object access. Source files, manifests, signed URLs and secrets are never committed here. PDF keys are content SHA-256 values; the handler verifies downloaded bytes against the authenticated manifest entry. Only list and PDF read operations exist. Existing verdict tables and endpoints are not modified.

The manifest preserves order edition, manuscript edition, branch, role and work/storage date separately. Acceptance must be backed by source evidence. Preferred selection is scoped to order, role and branch, and unresolved same-edition content conflicts remain unconfirmed.

Run `node --test scripts/theory-review/test-core.mjs`, `node scripts/test-theory-ui.mjs`, and `npm run check:design`. Live checks require a reviewer session and private material; report separately from fixture checks. A synthetic QA session is not verification of the real member-login flow.
