# D9 Pages preview package

Only `pages-preview` is in scope. No Cloudflare project, integration, deployment,
custom domain, DNS, or production change is performed by these files.

Build with Node 22 and Python 3:

```sh
npm ci --ignore-scripts
npm run build:pages
```

Pages Build command: `npm run build:pages` (dependencies installed before build).

Build output directory: `dist`. Framework: None. Root: repository root.
The builder also rejects Pages builds on any branch other than `pages-preview`.
A future connection needs separate authorization; Save and Deploy initiates a
build/deployment. Branch controls do not establish that an initial deployment is skipped.

`scripts/pages-public-files.json` lists 308 exact file paths, each with its
referring public file and literal reference. Starting entry: `index.html`.
Only those files are copied; repository tracking alone is not the publication basis.
No directory glob is used. Internal, administrative, pilot and review pages,
`docs`, `scripts`, `node_modules`, CNAME and redirect/worker configuration are excluded.
HTML/CSS required asset references must remain inside this list; missing files,
path traversal and symlink components fail the build. Source and output hashes
are recorded in local `dist-audit.json`, outside the publish directory.

The eleven JSON/PDF files in the list were additionally checked against their
existing public www.deltaskill.co.kr URLs on 2026-12-05: all HTTP 200 and identical
SHA-256. These are public navigation/catalog/sample dependencies, not files
included merely because tracked. Public availability alone does not certify
absence of personal data or prove a separate publication approval for new content.

Validation: Node v22.23.1; npm ci (lifecycle scripts disabled), application runtime,
home entry, package build and design guard passed. Static local HTTP returned
identical bytes for 308/308 files; extra output files and hash mismatches: zero.
Traversal/internal paths, symlink and missing required asset: 14/14 rejected.
A main-branch Pages build was rejected. No UI source changed.

Scope limits: JS-created URLs, remote assets, live auth/payment/API services and
all dynamic routes are not certified by a static dependency package. Public links
to excluded administrative/pilot/review pages remain unchanged and are deliberate
preview boundaries. Unresolved JS literal candidates are not treated as static
asset failures; HTML/CSS required assets were checked separately with zero missing.
The secret-marker scan found no high-risk markers; it is not a full security audit.
Detailed local evidence: `_일터_1205_87` (not published).
