# MOTIONVERSE®

**Beyond the Dimensions.**

## Overview

MOTIONVERSE is a full-stack creative technology studio platform for exploring procedural 3D worlds, experimenting with materials, and managing creative projects. Visitors can interact with real-time WebGL scenes and submit project inquiries. Registered users can save their work, while studio staff manage published content, media, users, and inquiries.

This BakarCipher portfolio project combines an interactive public website with a persistent creative workspace and a role-protected administration interface. Showcase projects are labeled original demonstrations rather than client commissions.

## Key Features

- **Five interactive worlds:** Chromatic Core, Cosmic Drift, Digital Terrain, Liquid Dimension, and Particle Universe, built with procedural geometry, physical materials, GLSL effects, and point-based particles.
- **Material laboratory:** edit geometry, colors, surface properties, lighting, motion, particle settings, and backgrounds; reset settings; import validated JSON; export JSON and PNG captures.
- **Creative workspace:** save, load, update, duplicate, rename, and delete presets; manage favorite worlds, scene snapshots, inquiry history, notifications, and profile settings.
- **Project showcase:** category filtering, search, featured projects, detail pages, creative process descriptions, technology lists, and linked media galleries.
- **Authentication:** email/password registration and login, logout, password visibility controls, password changes, password reset flows, and database-backed sessions.
- **Studio administration:** manage projects, predefined world configurations, shared material presets, supported CMS sections, user roles, account activation, session revocation, and audit records.
- **Project inquiries:** capture project details and contact information; signed-in users receive administrator responses and notifications in their workspace.
- **Media library:** staff uploads, metadata, previews, search, project references, and deletion checks for supported images, MP4 videos, and self-contained GLB files.
- **Analytics and reporting:** counts derived from stored users, projects, presets, inquiries, and application events; CSV exports and branded PDF reports with contents, charts, and page numbers.
- **Presentation and accessibility:** responsive layouts, keyboard focus styles, skip navigation, reduced-motion handling, animated navigation, graphics quality options, and a non-WebGL fallback.

### Interactive Worlds

| World | Implemented experience |
| --- | --- |
| Chromatic Core | Iridescent procedural sculpture with material editing, lighting, hover interaction, and rotation. |
| Cosmic Drift | Procedural planet, orbit ring, instanced satellites, star points, and a shader-based nebula. |
| Digital Terrain | Animated shader-displaced landscape with adjustable wave amplitude, color, and motion. |
| Liquid Dimension | Organic shader deformation driven by time and pointer position. |
| Particle Universe | Configurable particle cloud with galaxy, sphere, and wave formations plus pointer attraction or repulsion. |

## Technology Stack

Technologies below are present in the source and package manifests. Major versions reflect the installed lockfile; exact versions are recorded in `package-lock.json`.

| Area | Technologies | Purpose |
| --- | --- | --- |
| Languages | TypeScript, JavaScript, GLSL, SQL, CSS | Application logic, procedural shaders, database migration, and styling. |
| Frontend | React 19, React DOM, Vite 7 | UI rendering, local development, and client builds. |
| Styling and icons | Tailwind CSS 4, custom CSS, Lucide React | Layouts, theme, responsive styles, and icons. |
| 3D rendering | Three.js, React Three Fiber 9, Drei, React Three Postprocessing | Canvas rendering, controls, environment lighting, materials, and bloom. |
| Animation | GSAP with ScrollTrigger, Motion, Lenis | Scroll-driven animation, UI transitions, and smooth scrolling. |
| Client state and routing | Zustand, TanStack Query, React Router | Validated local scene state, API data caching, and navigation. |
| Backend | Node.js, Express 5, tsx | API server and TypeScript execution. |
| Database | PostgreSQL, Prisma 6 | Relational persistence, generated client, and migrations. |
| Validation and security | Zod, Argon2id, Helmet, cookie-parser, express-rate-limit | Input schemas, password hashing, headers, cookies, and request limits. |
| Uploads and reports | Multer, PDFKit | Supported media uploads and PDF generation. |
| Testing | Vitest 4.1.12, Supertest, Playwright | Schema tests, API/database integration tests, and browser workflows. |
| Development tooling | Docker Compose, embedded-postgres, concurrently, Prettier | Local services, optional embedded database, process orchestration, and formatting. |

## Architecture

The React client communicates with the Express API through same-origin `/api` requests. During development, Vite proxies `/api` and `/uploads` to Express. For compiled-client serving, Express can serve `dist` and provide the SPA route fallback.

Shared Zod schemas validate scene settings and project/inquiry inputs. Zustand persists laboratory settings in browser storage; authenticated presets and workspace records are stored in PostgreSQL through Prisma. Session cookies identify server-side sessions, while authorization and ownership checks run in the API independently of the UI.

The 3D engine is loaded lazily. Only the active world's scene is mounted. It uses procedural geometry and lighting rather than downloaded model assets, bounded pixel ratios, a low-quality particle cap, offscreen/background render pausing, and context-loss fallback handling. GSAP and Lenis coordinate scrolling; Motion manages separate UI transitions.

## Project Structure

```text
MOTIONVERSE/
├── src/
│   ├── main.tsx                 # React entry point and routes
│   ├── api.ts                   # API client and download helpers
│   ├── shared.ts                # Zod schemas, world metadata, demo projects
│   ├── store.ts                 # Persisted laboratory and quality settings
│   ├── styles.css               # Theme, responsive layouts, motion fallbacks
│   ├── components/
│   │   ├── Scene.tsx            # Procedural worlds and rendering engine
│   │   ├── UI.tsx               # Layout, auth context, notifications
│   │   └── Pointer.tsx          # Desktop cursor and magnetic effects
│   └── pages/                   # Public pages, lab, auth, workspace, admin
├── server/
│   ├── app.ts                   # API routes, uploads, reporting, static serving
│   ├── security.ts              # Sessions, roles, CSRF, audit helpers
│   ├── db.ts                    # Prisma client
│   └── index.ts                 # API startup
├── prisma/
│   ├── schema.prisma            # Relational models and indexes
│   ├── migrations/              # Committed PostgreSQL migration
│   └── seed.ts                  # Idempotent content and optional demo admin
├── scripts/                     # Local database, integration and visual helpers
├── tests/                       # Validation, API/database and browser tests
├── .env.example                 # Existing configuration template; review before use
├── docker-compose.yml           # Local development database/application services
├── Dockerfile
├── package.json
└── package-lock.json
```

## Prerequisites

- **Node.js 24** is the version used by the Dockerfile. The locked Vite version accepts Node.js 20.19 or Node.js 22.12 and later; use a version compatible with the complete dependency set.
- **npm** to install the committed lockfile.
- **PostgreSQL**, supplied by an existing server, the PostgreSQL 17 Compose service, or the optional development-only embedded runtime.
- **Docker with Compose**, only if using container-based setup.
- A browser with **WebGL2** for live 3D and PNG capture. Non-3D workflows and JSON controls have fallback support.
- A compatible **Playwright Chromium** installation for browser tests.

## Installation

Run commands from the project root. Examples use PowerShell.

```powershell
npm ci
Copy-Item .env.example .env
```

Before proceeding, edit `.env` with your own local database configuration. The template contains no working credentials. Provide your own private connection details; Compose requires explicit database credentials. Set `SEED_DEV_ADMIN=false` unless you explicitly intend to provision the isolated development administrator described below.

```powershell
npm run db:generate
```

Do not overwrite an existing private `.env` file when repeating setup.

## Configuration

These are illustrative placeholders, not working credentials. Replace them before use and URL-encode special characters in database passwords.

```dotenv
DATABASE_URL=postgresql://<db-user>:<url-encoded-password>@127.0.0.1:5432/<db-name>?schema=public
PORT=3001
APP_ORIGIN=http://127.0.0.1:5173
NODE_ENV=development
SEED_DEV_ADMIN=false
DEV_ADMIN_EMAIL=
DEV_ADMIN_PASSWORD=
POSTGRES_PASSWORD=
DOCKER_DATABASE_URL=
RESET_MAIL_WEBHOOK=
RESET_MAIL_TOKEN=
```

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection consumed by Prisma and the embedded development database helper. |
| `PORT` | Express port; defaults to `3001`. The Vite proxy is configured for port `3001`. |
| `APP_ORIGIN` | Exact browser origin accepted for requests that include an Origin header, and base URL for password-reset links. |
| `NODE_ENV` | Enables production cookie behavior and static serving; prevents the development administrator seed when set to `production`. |
| `SEED_DEV_ADMIN` | Opts into local administrator provisioning only when exactly `true` and outside production. |
| `DEV_ADMIN_EMAIL`, `DEV_ADMIN_PASSWORD` | Private administrator identity and a 12–128-character password; both required when local administrator seeding is enabled. No built-in account or password exists. |
| `SERVE_BUILD` | Set to `true` to serve `dist` through Express without changing development mode. |
| `RESET_MAIL_WEBHOOK` | Optional trusted mail adapter endpoint receiving an email address and reset URL. Use HTTPS for deployment. |
| `RESET_MAIL_TOKEN` | Optional bearer credential for that adapter; keep private. |
| `POSTGRES_PASSWORD` | Required private Compose database password; no fallback password is provided. |
| `DOCKER_DATABASE_URL` | Required private connection for the Compose app, using hostname `db`, database/user `motionverse`, and a URL-encoded password matching `POSTGRES_PASSWORD`. |
| `TEST_ADMIN_EMAIL`, `TEST_ADMIN_PASSWORD` | Optional private test account credentials; authenticated tests otherwise use `DEV_ADMIN_EMAIL`/`DEV_ADMIN_PASSWORD`. |
| `TEST_DATABASE` | Explicit opt-in for database tests; the integration helper sets it automatically. |
| `PLAYWRIGHT_BASE_URL` | Use an already running target server instead of the test runner starting Vite. |
| `PLAYWRIGHT_EXECUTABLE_PATH` | Optional path to a compatible installed Chromium executable. |

Never commit `.env`, database files, uploaded private media, session/reset artifacts, or credential-containing documentation.

## Database Setup

Choose **one** database option. The embedded server and Compose service both default to port `5432`; do not run them on that port simultaneously.

### Option A: Docker PostgreSQL

Set a private local `POSTGRES_PASSWORD` in your environment or `.env`, and make `DATABASE_URL` match the role and database defined in `docker-compose.yml`.

```powershell
docker compose up -d db
```

### Option B: Embedded development PostgreSQL

```powershell
npm run db:local
```

Keep this terminal open. The helper uses the local `DATABASE_URL`, binds to loopback, persists its cluster under ignored `.local/postgres`, and refuses production mode. Changing a configuration file does not rotate credentials in an existing database cluster or volume.

### Apply Migration and Seed Content

With PostgreSQL running:

```powershell
npm run db:migrate
npm run db:seed
```

The seed creates the five predefined world records, original demonstration projects, and supported CMS content through upserts that preserve existing edits.

The schema includes users, roles, sessions, password resets, projects and media references, world configurations, material presets, favorites, snapshots, inquiries and responses, media assets, content sections, analytics events, notifications, reports, and audit logs. It defines relational constraints and relevant indexes.

## Running the Application

### Development

In a separate terminal from the embedded database, if used:

```powershell
npm run dev
```

- Frontend: [http://127.0.0.1:5173](http://127.0.0.1:5173)
- API: [http://127.0.0.1:3001](http://127.0.0.1:3001)
- Database health endpoint: `/api/health`

Use the exact hostname and port configured by `APP_ORIGIN`. Switching between `localhost` and `127.0.0.1` can cause origin or cookie problems.

### Compiled Client and API

```powershell
npm run build
$env:SERVE_BUILD = 'true'
$env:APP_ORIGIN = 'http://127.0.0.1:3001'
npm start
```

This serves the compiled client and API on the Express port. `npm start` alone does not serve the client unless `SERVE_BUILD=true` or `NODE_ENV=production`.

### Full Docker Development Stack

```powershell
docker compose up --build
```

The application is mapped to [http://localhost:3001](http://localhost:3001). Compose starts the database, applies migrations, and runs the seed. Its application service explicitly sets development mode; administrator provisioning is disabled unless you opt in and supply private credentials. Review these settings before use.

**Packaging note:** Docker and Git rules exclude the local security review, private configuration, local runtime data, test output, and archives. Generic ZIP tools must still use explicit exclusions or a reviewed allowlist.

## Authentication and User Roles

Authentication uses email and password with **Argon2id** hashing. Random session tokens are stored in an HTTP-only, SameSite=Lax cookie; PostgreSQL stores their hashes and expiration. Cookies are marked Secure in production. Authenticated mutations require the session CSRF token. Request-origin checks, rate limiting, schema validation, backend role checks, and ownership filters provide additional controls.

| Role | Implemented access |
| --- | --- |
| `USER` | Own presets, favorite worlds, snapshots, inquiries, notifications, and profile/security settings. |
| `CREATIVE_DESIGNER` | User features plus projects, world settings, shared presets, media uploads/linking, and statistics. |
| `CONTENT_MANAGER` | Designer access plus CMS content, inquiry responses, reports, and project/media deletion. |
| `SUPER_ADMIN` | All preceding features plus account/staff creation, role changes, activation, session revocation, user activity, and audit logs. |

Public registration creates only `USER` accounts. Private workspace records are filtered by owner; default material presets are intentionally shared with authenticated users. Uploaded media becomes public when linked to a published project; other media requires staff access.

Password changes and successful password resets revoke sessions. Reset tokens are hashed, expire after one hour, and are consumed once. A configured mail webhook handles delivery; otherwise development mode prints the reset URL in the API terminal. Protect that terminal output. Production mail delivery is not verified.

## Demo Account Setup

Administrator seeding is **opt-in and environment-configured**, with no hardcoded email or password. It is disabled in production even if the opt-in flag is set.

In a private local `.env`, configure `DEV_ADMIN_EMAIL` and a unique `DEV_ADMIN_PASSWORD` (12–128 characters). Use an isolated development database, then:

```powershell
$env:NODE_ENV = 'development'
$env:SEED_DEV_ADMIN = 'true'
npm run db:seed
```

Return `SEED_DEV_ADMIN` to `false` afterward. Do not put credentials in commands that could enter shell history. Authenticated integration/browser tests use `TEST_ADMIN_EMAIL`/`TEST_ADMIN_PASSWORD`, falling back to the private `DEV_ADMIN_*` values.

The seed preserves existing users; it does not reset their password, role, or activation state. Use workspace security settings or the password-reset flow for an existing account. Development reset links appear only in the private API terminal when no mail adapter is configured. Failed delivery returns the same generic response as an unknown account, discards the undelivered reset token, and logs a constant operational message without the identity/token.

Use separate production data and a reviewed administrator-provisioning process. There is no standalone production administrator-bootstrap command. Existing local databases created before the release hardening may still contain a legacy account; rotate or deactivate it privately before any reuse. Such databases and credential-containing project notes are excluded from the release archive.

## Screenshots

Existing local reference captures are located at:

- `.local/home-desktop.png` — desktop landing page.
- `.local/home-mobile.png` — mobile landing page.

These files are intentionally Git-ignored and will not appear in a public clone. No public screenshot assets are currently included in a dedicated documentation folder. Before adding public images, review and copy approved captures into that folder in a separate documentation-assets change.

Recommended additional views: an interactive world, the material lab, a sanitized workspace, and sanitized administration pages. Avoid exposing account identities, inquiries, credentials, or private operational data.

## Testing

| Command | Coverage and requirements |
| --- | --- |
| `npm test` | Thirteen schema, dependency-compatibility, and security regression tests; twelve database tests are skipped unless explicitly enabled. Requires installed dependencies and a generated Prisma client. |
| `npm run test:integration` | Enables the twelve Supertest/PostgreSQL workflow tests. Requires a migrated, seeded, disposable development database and a privately configured development administrator. |
| `npm run test:e2e` | Nine Playwright browser tests covering public routes, five rendered worlds, lab controls/exports, responsive and reduced-motion behavior, and an authenticated preset/admin workflow. Requires PostgreSQL, seeded content, private test-administrator credentials, and Chromium. |
| `npm run build` | TypeScript validation and Vite client build. |

Install the browser only when needed:

```powershell
npx playwright install chromium
```

For an already running compiled application, set `PLAYWRIGHT_BASE_URL` to its origin before browser tests; the automatic Vite server is then skipped. `PLAYWRIGHT_EXECUTABLE_PATH` supports an existing compatible runtime.

Database tests create/delete fixtures and temporarily modify content; use a disposable database, never production. Genuine test activity can remain in audit or event records. Playwright explicitly uses ANGLE/SwiftShader, so these checks exercise **software WebGL**, not hardware GPU performance.

**Earlier implementation verification (17 November 2026):** 16 validation/database tests, nine browser tests against compiled assets, a successful build, and a visually inspected three-page PDF report. **Release verification (20 November 2026):** 25 validation/security/dependency/database tests and all nine browser tests passed against a new isolated PostgreSQL database and the compiled app. Prisma validation/generation and the TypeScript/Vite build passed. The complete npm audit reported zero advisories. Desktop/mobile footer layout, link attributes, and overflow checks passed. WebGL tests use software rendering, not hardware GPU profiling.

### Dependency advisory resolution

Prisma and Prisma Client remain on **6.19.3**. A narrowly scoped npm override selects `deepmerge-ts@8.0.0` only beneath `@prisma/config@6.19.3` to resolve GHSA-ggr8-5vv4-36mx. Compatibility is covered by configuration-loader, callback/collection, and cyclic-object regression tests. The patch changes Map merging behavior, so this override is verified for this project's current configuration, not arbitrary future Prisma config modules. See [Dependency security notes](DEPENDENCY_SECURITY.md).

Vitest is pinned to patched **4.1.12** to remove the separately discovered mocker/worker-tool advisories. The application dependencies, Vite version, database architecture, and Prisma major version were retained.

## Known Limitations

- Production deployment, Docker execution, real mail delivery, hardware GPU profiling, and broad cross-browser/manual QA are **Not verified**.
- Password-reset delivery requires a separately configured mail adapter. Guest inquiry responses are not automatically emailed; in-app responses require an account-linked inquiry.
- Snapshots are stored as PNG data in PostgreSQL. Object storage, per-user storage quotas, and automated retention are not implemented.
- Media validation uses file signatures and GLB external-resource checks rather than a full decoding or malware-scanning pipeline. Raw GLTF and HDR/EXR uploads are unsupported; managed GLB files are not loaded into the procedural worlds.
- CMS editing is limited to predefined plain-text sections and supported world schemas. Unpublished text sections can fall back to bundled editorial content. It is not an arbitrary page or shader editor.
- Material controls affect the relevant rendering system: physical surface controls apply to sculptures/planets, while terrain and particles use their dedicated shader/motion settings. Low graphics quality caps particle density.
- Public presentation includes demo fallbacks during API failures; workspace persistence and administration require the backend and database.
- Analytics counts stored records/events, including repeat visits and test actions; it does not measure unique visitors or inferred conversions.
- The code does not configure distributed rate-limit storage, email verification, backup/restore automation, or a dedicated production-admin provisioning workflow.
- No repository-level license file is present. This README does not establish reuse permissions for the project or its dependencies.

### Troubleshooting

- **Database unavailable / HTTP 503:** start PostgreSQL, confirm `DATABASE_URL`, apply migrations, and seed; check `/api/health`.
- **Origin/CSRF error:** use the configured origin and refresh after session revocation.
- **Demo account unchanged:** seeding preserves existing users; use the password-change/reset workflow instead.
- **Native module error:** check Node compatibility and installation of Prisma/Argon2 runtime artifacts.
- **WebGL unavailable:** enable WebGL2 or try a compatible browser. PNG capture needs a functioning canvas; JSON controls remain available.
- **Browser launch failure:** install the matching Chromium runtime or configure a compatible executable. The previous implementation session used an alternate installed headless runtime after the default full Chromium runtime crashed.

## Developer

Crafted by **BakarCipher**.

[LinkedIn](https://www.linkedin.com/in/bakarcipher/)
