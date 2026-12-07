# Veylora

Veylora is a local-first library and reader for manga, manhwa, manhua, webtoons, and comics. It keeps archive files on your filesystem and uses PostgreSQL for series metadata, reading progress, preferences, bookmarks, collections, and library scan records.

> **Project status:** Veylora is under active development and intended for trusted local use. It supports local username/password accounts, but does not yet include administrator roles, invitations, or password recovery. Do not expose it directly to the public internet.

## Product overview

Veylora is a self-hosted home for a personal collection of manga, manhwa, manhua, webtoons, and comics. It combines archive import and library organization with a focused reader, so you can browse your collection, pick up where you stopped, and keep your reading setup consistent without relying on a hosted reading catalog.

The original CBZ, ZIP, and CBR files stay in the directory configured by `VEYLORA_BOOKS_DIR`. PostgreSQL stores the library index and account data such as reading progress, bookmarks, favorites, collections, and preferences. The library and source archives are shared by accounts on one installation, while reading state and preferences are per account. Veylora is designed for a trusted home or private network; it is not an online content service or a public multi-tenant deployment.

### Screenshots

The account screen adapts to both desktop and narrow mobile viewports:

<p align="center">
  <img src="docs/screenshots/sign-in-desktop.png" alt="Veylora create-account screen on desktop" width="720" />
</p>

Reader defaults keep Web and Mobile profiles separate:

<p align="center">
  <img src="docs/screenshots/reader-settings-desktop.png" alt="Reader defaults for the Web profile" width="720" />
</p>

The desktop web workflow includes the homepage, library, book details, and reader. User-owned titles and artwork are replaced with generic placeholders in these captures.

<p align="center">
  <img src="docs/screenshots/home-web.png" alt="Veylora desktop homepage" width="720" />
</p>
<p align="center">
  <img src="docs/screenshots/library-web.png" alt="Veylora desktop library with anonymized series cards" width="720" />
</p>
<p align="center">
  <img src="docs/screenshots/book-details-web.png" alt="Veylora desktop book details and chapter list" width="720" />
</p>
<p align="center">
  <img src="docs/screenshots/reader-web.png" alt="Veylora desktop reader with a neutral artwork placeholder" width="720" />
</p>

### How to use Veylora

1. **Set up and sign in.** Start Veylora using the [Getting started](#getting-started) steps below, open `http://localhost:3000`, and create the first account. After that, sign in with that account on the devices you use. Progress and account preferences are saved to the configured database.
2. **Add your collection.** Choose **Import** in the navigation to upload CBZ, ZIP, or CBR chapter archives, or scan the existing books directory. For a new series, add its title and optionally its format, author, description, genres, and cover. For an existing series, choose it and assign chapter numbers before submitting. The importer can process up to 100 archives per request; each archive is limited to 2 GiB and the request to 4 GiB total. Existing chapter files are not overwritten.
3. **Browse and organize.** Open **My library** to search titles, switch between grid and list layouts, filter by genre/status/collection, and sort by recent activity, title, chapter count, or reading progress. Open a series to review its chapters and metadata. Use Favorites and Collections to build your own shelves; Continue reading and Reading history help you return to recent work.
4. **Read a chapter.** Select a chapter to open the reader. Choose vertical scrolling or single-page mode, set left-to-right or right-to-left navigation, and tune zoom and page width from Reading settings. The reader saves the current page to your account and resumes from that point later. Chapter images are preloaded in the background with bounded concurrency, while responsive image variants are cached by the server.
5. **Keep device preferences separate.** In reader settings, choose the Web or Mobile profile and adjust its mode, direction, width, zoom, and controls. Veylora selects the matching profile for the current viewport; both profiles belong to your signed-in account.
6. **Tune the installation.** Open Settings to manage appearance, default library layout, automatic scanning, storage/cache usage, and reader defaults. The PWA can be installed from a supported browser, but its offline support is currently limited to the fallback page and icons (not offline reading).

## Features

- **Personal library:** Search, filter, sort, and browse series in grid or list layouts. Maintain series metadata, formats, authors, genres, covers, favorites, reading statuses, and collections.
- **Archive management:** Import multiple chapter archives or scan an existing books directory. Background jobs index archives, report progress, support retry/cancellation, and avoid overwriting existing chapters.
- **Reader:** Read vertical or single-page, choose reading direction, and adjust page width and zoom. Progress is saved per account; chapter pages use responsive WebP variants where appropriate, preserve animated GIFs, and share a bounded local cache.
- **Reading organization:** Continue reading, recent activity, history, bookmarks, favorites, and collections make it easier to track a large personal library.
- **Account preferences:** Store account settings in PostgreSQL, including separate Web and Mobile reader profiles. Manage the account username and password from the profile dialog.
- **Self-hosting tools:** Configure the archive and cache directories, monitor storage and background jobs, use the health endpoint, and optionally expose token-protected Prometheus metrics with the supplied alert rules.
- **PWA support:** Install on supported browsers and use the offline fallback page; library data and reading pages are not yet available offline.

## Technology

- Next.js App Router, React, and TypeScript
- PostgreSQL with `pg` and Drizzle schema definitions
- TanStack Query for client-side API data
- Zod for request validation

## Requirements

- Node.js 20.9 or newer
- npm 10 or newer
- PostgreSQL (the configured database must exist before running migrations)
- A directory for your CBZ/ZIP/CBR archives

## Getting started

1. Clone the repository and install dependencies:

   ```sh
   git clone <repository-url>
   cd Veylora
   npm install
   ```

2. Create your local environment file and set the database URL and archive directory:

   ```sh
   cp .env.example .env.local
   ```

   Edit `.env.local` with your own PostgreSQL credentials and paths. **Never commit `.env.local` or real credentials.**

3. Apply database migrations and start the development server:

   ```sh
   npm run db:migrate
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000). The `/api/health` endpoint checks database connectivity and that the configured archive directory is available.

5. Create the first account from the sign-in page. It adopts the existing `local` profile so its reading data is preserved; further accounts can be registered there. Each account has its own reading progress, status, favorites, bookmarks, collections, and personal preferences. The archive library and metadata are shared.

## Run with Docker Compose

The Compose setup runs the production app in one container and connects it to PostgreSQL already running on the host. It bind-mounts the archive directory at the same absolute path inside the container by default, preserving archive paths already stored in PostgreSQL, and keeps the page cache in a named volume. If `DATABASE_URL` uses `localhost`, `127.0.0.1`, or `::1`, the container entrypoint maps that host to `host.docker.internal`; any other database hostname is left unchanged.

1. Copy `docker.env.example` to `.env` and set `DATABASE_URL`, `VEYLORA_BOOKS_HOST_PATH`, and `VEYLORA_BOOKS_DIR`. Compose loads the application environment from `.env`; keep `VEYLORA_BOOKS_DIR` equal to the absolute archive-path prefix already stored in PostgreSQL, as it is also the container-side mount target. The entrypoint maps localhost database URLs to `host.docker.internal`.
2. Ensure the host PostgreSQL server accepts connections from Docker's bridge network, and that the host books directory exists and is writable by the container's `node` user (UID 1000 by default).
3. Build and start the app:

   ```sh
   docker compose up --build -d
   docker compose logs -f app
   ```

   The container applies pending migrations before starting Next.js. Open [http://localhost:3000](http://localhost:3000), or use the configured `VEYLORA_PORT`.

4. Stop the app with `docker compose down`. The `veylora-cache` volume and host books directory are retained. `docker compose down -v` also removes the cache volume.

The application container intentionally does not include PostgreSQL backup utilities. Run `npm run db:backup` and `npm run db:restore` from a host with compatible `pg_dump`/`pg_restore` tools, or use a separate PostgreSQL client container. The database and books directory must still be backed up together. Compose runs one application instance because each instance starts scan/upload workers and a filesystem watcher.

## Configuration

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `DATABASE_URL` | Recommended | `postgresql://localhost:5432/books` | PostgreSQL connection string. Set credentials in `.env.local`. |
| `VEYLORA_BOOKS_DIR` | No | `/mnt/data/Docker/books` | Directory containing uploaded and existing archives. |
| `VEYLORA_CACHE_DIR` | No | `./storage/cache` | On-disk cache for pages served from archives. |
| `DATABASE_POOL_SIZE` | No | `10` | Maximum PostgreSQL connections in the application pool. |
| `VEYLORA_METRICS_TOKEN` | No | Disabled | Secret of at least 32 characters used to authorize Prometheus requests to `/api/metrics`. |

Account registration is open to users who can reach the app. Use it only on a trusted network; the app currently has no invitation or administrator controls. Automatic scanning is a shared library setting.

The application expects the PostgreSQL database to be created in advance. `npm run db:migrate` applies the SQL files in `drizzle/migrations`.

## Archive storage

Uploads are stored under `VEYLORA_BOOKS_DIR`, grouped by series and named with the chapter number, for example:

```text
<VEYLORA_BOOKS_DIR>/
  The Example Series/
    Chapter 001.cbz
    Chapter 002.zip
    Chapter 003.cbr
```

The import dialog accepts up to 100 CBZ, ZIP, or CBR archives per request (up to 2 GiB per archive and 4 GiB total per request). Existing files are not overwritten. Supported page images include JPG/JPEG, PNG, WebP, AVIF, and GIF. CBR reading uses `node-unrar-js`; multi-volume RAR archives are not supported.

Original archives remain in the configured books directory. Veylora reads pages on demand rather than extracting archives to arbitrary locations. Upload promotion avoids overwriting existing chapters, prefers hard links when the filesystem supports them, and falls back to an exclusive copy for filesystems such as VFAT that reject hard links. The cache can be cleared from the app's settings.

To use a folder cover automatically, place an image named `cover.jpg`, `cover.png`, `cover.webp`, `cover.avif`, or `cover.gif` directly inside the series folder. Library scans and imports update existing series entries to use the discovered cover; an explicitly uploaded or selected cover remains preferred.

## Useful commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server. |
| `npm run build` | Run type checking and linting, then create a production build. |
| `npm run start` | Serve the production build. |
| `npm run typecheck` | Run the TypeScript compiler without emitting files. |
| `npm run lint` | Run ESLint. |
| `npm run db:migrate` | Apply unapplied database migrations. |
| `npm run db:reset -- --confirm` | Destructively reset application data in the local `books` database. |
| `npm run db:backup` | Write a compressed PostgreSQL backup under `backups/`. |
| `npm run db:restore -- <dump-file> --confirm` | Restore a backup to the local `books` database. |
| `npm run test:integration` | Run API and workflow tests against an isolated temporary schema. |
| `npm run benchmark:library` | Measure library pagination, search, and chapter-count sorting on generated data. |

The database reset command requires the explicit `--confirm` flag, refuses non-local databases and active scans, preserves schema and migration history, and does not delete archive files. Back up your database before using it.

## Project layout

```text
src/
  app/                 Pages and API route handlers
  components/          Library, reader, settings, and shared UI
  services/            API clients and query hooks
  server/              Database, repositories, archive, and filesystem logic
  stores/              Client-side preference state
  types/               Shared domain types
drizzle/migrations/    PostgreSQL migrations
scripts/               Migration and local reset scripts
tests/                 Integration tests and synthetic library benchmark
monitoring/            Prometheus alert rules
```

## Current limitations

- User registration is open, and there are no administrator roles, invitations, or password recovery.
- The scan and upload workers run in the Next.js Node process. Queued work survives restarts; abandoned jobs are reclaimed after a five-minute lease and retried up to three attempts with backoff. Upload bytes are received and staged during the request, while archive validation, promotion, and indexing run asynchronously.
- PWA installation and its offline fallback require HTTPS except on localhost; only the fallback page and icons are cached. Library and reader pages are not available offline. Progress and account preferences are stored in PostgreSQL for use across signed-in devices, but real-time updates and concurrent-edit conflict resolution are not implemented.
- Production-scale load testing and broader deployment security validation remain outstanding.

See [docs/operations.md](docs/operations.md) for deployment, monitoring, backup, restore, and troubleshooting guidance, and [CHECKLIST.md](CHECKLIST.md) and [DELIVERY_PHASES.md](DELIVERY_PHASES.md) for implementation and remaining verification work. No license has been selected for this repository yet.
