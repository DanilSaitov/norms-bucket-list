# Norm's Bucket List

UNC Charlotte campus-traditions app. It is mid-overhaul: from a capstone project with staff-approved submissions to a self-managed bucket list where a student logs a tradition with a photo and it is done. Phone-first web app now, Android app later.

Read before working:

- `docs/ROADMAP.md`: the plan and what has landed.
- `docs/FEATURES.md`: what the app must keep doing, and what is deliberately parked or dropped.
- `docs/DESIGN.md`: how it should look and feel.
- `docs/LEAD.md`: how the lead/developer loop runs.

## Stack
- **Backend** (`src/`): Node + Express 5, CommonJS (`require`). Prisma 6 on PostgreSQL. JWT in an httpOnly `auth_token` cookie.
- **Frontend** (`frontend/`): React 19 + Vite, ES modules, react-router-dom, axios. Requests go to the relative `/api`; in development Vite proxies `/api` and `/uploads` to `http://localhost:3000`, so they are same-origin.
- **Tests**: Jest in `tests/` (backend; `jest.config.js` limits it to that folder). Vitest with jsdom in `frontend/`.

## Commands (run from repo root)
| Task | Command |
|---|---|
| Backend tests | `npm test` |
| One test file | `npx jest tests/auth.test.js` |
| Start API (port 3000) | `npm start` |
| Start frontend (port 5173) | `npm --prefix frontend run dev` |
| Frontend for a phone on the same network | `npm --prefix frontend run dev -- --host`, then open `http://<computer's address>:5173` |
| Frontend tests (run once) | `npm --prefix frontend test` |
| Frontend lint | `npm --prefix frontend run lint` |
| Frontend build | `npm --prefix frontend run build` |
| Apply migrations | `npx prisma migrate deploy` |
| New migration after schema change | `npx prisma migrate dev --name <name>` |
| Seed (admin, 18 traditions) | `npx prisma db seed` |
| Regenerate Prisma client | `npx prisma generate` |

## Layout
- `src/app.js`: Express app: helmet, CORS (any localhost port), the public `/uploads/traditions` static route for tradition banners, serving `BANNERS_DIR` from `src/photos.js` (the one place with `Cross-Origin-Resource-Policy: cross-origin`, so the interface can load them; nothing else under `uploads/` is served), routes, then the JSON 404 for `/api` and the error middleware. Exports `app`; does not listen.
- `src/server.js`: requires the app and listens on `PORT` (default 3000). `npm start` runs it.
- `src/routes/` and `src/controllers/`: one pair per subject, `auth`, `traditions`, `entries`, `photos`, `suggestions`, `feedback`. A routes file holds paths, middleware and zod schemas; its controller holds the handlers. Suggestions live under `/api/traditions/suggestions`, so `app.js` mounts the suggestions router on that prefix before the traditions router.
- Routes: `/api/auth` (sign-up, login, logout, `me`, password, `PUT`/`DELETE /me/avatar` with a multipart `photo`); `/api/traditions` (public active list with `?search=` and `?tags=`, `tags`; admin: `all` including retired, create, `PATCH /:traditionId` which also retires and restores with `is_active`, `upload-image`; traditions are never deleted); `/api/entries` (the caller's own entries: list, create, `PATCH`, `DELETE`; multipart with a `photo` file and an optional `note`); `/api/photos/:name` (`?size=thumb` for the 400-pixel copy); `/api/traditions/suggestions`; `/api/feedback`.
- `src/photos.js`: the only code that reads, writes, deletes or locates image files. `savePhoto(buffer, { maxSize, banner })` decodes once with sharp (JPEG, PNG, WebP or GIF only; first frame; at most 50 million input pixels, `MAX_INPUT_PIXELS`), applies the EXIF orientation, fits it within `maxSize` pixels and writes `<uuid>.webp` with no metadata, then makes the 400-pixel `<uuid>-thumb.webp` from that WebP, and returns the UUID; anything it cannot decode is `400 "That file is not a photo we can read. Use a JPEG or PNG."`. Entry photos (1600) and avatars (512) go to `PHOTOS_DIR`, `uploads/photos/` (gitignored); banners (`banner: true`, 1600, no thumbnail) go to `BANNERS_DIR`, `uploads/traditions/`. `deletePhoto(name)` and `photoPath(name, size)`. Under `NODE_ENV=test` both folders sit in a temporary directory that `tests/globalTeardown.js` removes.
- Photos are private. `Entry.photo` and `User.avatar` hold the bare name; API responses return it and the interface builds `/api/photos/<name>`. `GET /api/photos/:name` serves a file only if the name is the caller's avatar or the photo of one of the caller's entries (one query; anything else, including someone else's photo, a name that is not a UUID, or a file that is gone from disk, is `404 { error: "Not found" }`), with `Cache-Control: private, max-age=31536000, immutable` and `Cross-Origin-Resource-Policy: same-site`. A replaced photo gets a new name. Files are written only after decoding succeeds and the old pair is deleted after the row changes; a create or update that fails after writing deletes the new pair. A replacement writes only if the row still holds the photo it read, so of two racing replacements the loser gets P2025 and cleans up (an entry answers 404, an avatar `409 { error: "Try again." }`).
- `src/middleware/auth.js`: reads `JWT_SECRET` (the app throws at startup if it is missing or under 32 characters), `signToken(userId, sessionVersion)`, `authenticate` (loads the user on every request and sets `req.userId`, `req.role` from the database; 401 if the account is gone or the token's `ver` is not the user's current `session_version`) and `requireRole(role)`, which takes a single role string (in practice `'admin'`). Roles: `student`, `admin`. Login signs the `session_version` read in the same query as the password hash; `changePassword` increments it in the same `update` that stores the new hash and gives the current session a fresh cookie with the new value, so every other session, including a login racing the change, is cut off.
- `src/middleware/validate.js`: `validate(schema)` runs a zod schema on `req.body`.
- `src/middleware/idParam.js`: `idParam('traditionId')` responds 400 unless the route parameter is a positive integer that fits Postgres INT4 (at most 2147483647, `idParam.MAX_ID`), and replaces it in `req.params` with the number.
- `src/middleware/rateLimits.js`: the login, sign-up and upload attempt limits, as constants at the top.
- `src/middleware/upload.js`: `upload(field)`, the one multer upload: memory storage, one file of at most 10 MB, a few small fields. Every multer error is a 400 with multer's message. It does not look at the client's MIME type or file name; `savePhoto` decoding is the only check.
- `src/config/database.js`: the single shared PrismaClient. Always import this; never `new PrismaClient()`.
- `prisma/schema.prisma`: models User, Tradition, Tag, Entry, Suggestion, Feedback. DB tables are snake_case via `@@map`. An Entry is one student's log of one tradition (`@@unique([user_id, tradition_id])`): it exists or it does not, with no status. Deleting a user deletes their entries, suggestions and feedback; a tradition with entries cannot be deleted, only retired.
- `prisma/migrations/`: the baseline migration (`init`), then `avatar` (replaces `users.profile_image_url` with `avatar`). Later schema changes add migrations on top.
- `prisma/seed.js`: the admin user and the owner's 18 traditions. Their titles, descriptions, tags and images are his text: do not edit them. Re-running the seed skips traditions whose title already exists.
- `frontend/vite.config.js`: the dev proxy (`server.proxy`) for `/api` and `/uploads`. On `/api` it drops the `Origin` header when it equals `http://` plus the request's own `Host`, so a phone opening the dev server by the computer's address is treated as same-origin; any other `Origin` reaches the API and is refused by its localhost-only CORS check. `vitest.config.js` holds the test settings.
- `frontend/src/api.js`: the one axios instance (`baseURL: '/api'`) and `photoUrl(name, size)`. Nothing else imports axios; pages call `api.get('/entries')` directly. Tradition `image` values are `/uploads/traditions/...` paths and are used as `src` as they are.
- `frontend/src/session.js`: `useSessionState()` holds the user (`undefined` until the first `GET /auth/me` answers, then the user or `null`), with `refresh()`, `setUser()` and `logout()`; `useSession()` reads it. Nothing else asks for `/auth/me`. Only the latest word counts: a re-read that answers after a newer re-read, a `setUser()` or a logout is ignored. A 401 from any request other than `GET /auth/me` re-reads the session rather than signing out, because a wrong current password is also a 401. `logout()` forgets the user only if `POST /auth/logout` succeeds, and otherwise rejects so Profile can say so. Login and sign-up call `refresh()` before navigating.
- `frontend/src/App.jsx`: provides the session and declares every route. `Guard` decides who sees what: `/home`, `/completed`, `/feedback` are student-only (an admin goes to `/admin`); `/profile`, `/suggest` need any signed-in user; `/admin` and its pages are admin-only (a student goes to `/home`); signed out goes to `/login`; unknown paths go to `/`. Every signed-in page re-reads the session when the path changes, since another tab may have signed out or in as someone else; the page is keyed on `user_id`, so a different account remounts it. It shows "Loading..." only until the first `/auth/me` answers, not on later re-reads. The server enforces roles; pages add no checks of their own.
- `frontend/src/index.css`: the two fonts (`@font-face` for the Latin files of `@fontsource-variable/inter` and `@fontsource-variable/archivo`, served by the app), the design tokens (`--color-*`, `--font` for Inter, `--font-display` for condensed Archivo, `--text-*`, `--space-*`, `--radius*`, `--tabbar-height`), the base styles (`h1` to `h3` in the display face), and the few shared classes: `.button` (`.button-quiet` for the secondary look; a `<label>` with the class is dimmed when its input is disabled), `.field` (a `<label>` wrapping its input), `.form-error`, `.visually-hidden`, `.loading`, and the focus ring for a label wrapping a file input (`PhotoPicker`). The display face is declared at 75% width only, so choosing `--font-display` is enough; no `font-stretch` at each use. New styles use the tokens rather than new colours, sizes or radii. Light only; see `docs/DESIGN.md`.
- `frontend/src/pages/`: one page + CSS file per screen.
- `frontend/src/traditions.js`: `TAG_LABELS`, the one map from stored tag name to the words shown (tile line, detail, tag filter); the API's tag values do not change. `matches()` copies the server's search rules in `src/controllers/traditions.js` (text in title or description, case-insensitive; a term naming a tag matches it; selected tags match any; search AND tags) and also accepts a tag's label as the term; change both together. Home, the Log sheet and `TraditionDetail` use it.
- `frontend/src/pages/Home.jsx`: fetches `GET /traditions` and `GET /entries` once and filters in the page; typing makes no requests. A green header with "Traditions", "x to go", a ring "7/18" and the search field with a filter button that opens the tags in a `Dialog`; an All / To do / Done switch (radio buttons) with counts; a grid of tiles (banner in grey when not done, the student's own thumbnail when done). Switch, search and tags combine with AND. The ring and counts are over the listed (active) traditions, ignore filters, and appear once both requests have answered. A tile opens `TraditionDetail` in a `Dialog`; a photo chosen there opens `LogFlow` beside it. Home keeps `entries` right without re-reading: a logged entry is added (on a 409 the list is read again), a changed one replaced, a removed one dropped. It passes the same handler to the shell as `onLogged`.
- `frontend/src/components/DashboardShell.jsx` (+ `.css`): the signed-in layout. It takes `children` and, on Home only, `onLogged(entry)`; it renders the tabs for the user's role as `NavLink`s (the current one gets `aria-current="page"`): a bar fixed to the bottom on phones, the same links along a white top bar from 768 px. Student: Traditions, Completed, Log, Suggest, Profile, where Log is a button, not a link: a raised green camera circle in the middle on phones (moved there with CSS `order`; it is last in the markup), a green pill at the right end from 768 px. It opens `LogSheet`; when a log from the sheet closes, the shell calls `onLogged`, or without it goes to `/home`, which loads the entries afresh. Admin: Home, Traditions, Suggestions, Feedback, Profile, no Log. Logout and the student's link to Feedback are on Profile. `.shell-main` pads its bottom by the bar's height so nothing hides under it.
- `frontend/src/components/LogSheet.jsx` (+ `.css`): "Log a tradition", a `Dialog` that fetches `/traditions` and `/entries` when it opens and lists the not-done ones with a search box. Each row is a `PhotoPicker`; a chosen photo opens `LogFlow` for that tradition, rendered beside the sheet's dialog rather than inside it, because React runs an ancestor dialog's `onClose` for a nested dialog's `close` event.
- `frontend/src/components/PhotoPicker.jsx`: a `<label>` around a visually hidden `<input type="file" accept="image/*">` (no `capture`, so the library is offered too), with `label` as the input's accessible name and `onPick(file)`. Every photo choice in the app goes through it; there is no visible native file control.
- `frontend/src/components/LogFlow.jsx` (+ `.css`): from a chosen photo to a logged entry. The confirm step (`Dialog` named "Log <title>": the photo from an object URL, revoked on change or unmount; an optional note; "Choose another"; "Log it") posts `/entries` and is `busy` while it does. A failure keeps photo and note and shows the server's message; a 409 shows "Already logged." with only the close button. Success swaps in a second `Dialog` named "Logged. Tradition n of m.", the full-window green moment (CSS animations only; every piece is styled in its end state and the keyframes lead up to it, so `prefers-reduced-motion` just sets `animation: none`; the visual parts are `aria-hidden`). Props `tradition`, `photo`, `done` and `total` (active traditions before this one), `onLogged(entry)` (on closing once the entry exists; `entry` is null after a 409) and `onClose` (closing before that).
- `frontend/src/components/TraditionDetail.jsx` (+ `.css`): the detail inside Home's dialog. Not done: an "Add photo" `PhotoPicker` (`onPhoto`). Done: the photo, date and note, with "Replace photo" (sent at once), "Edit note" / "Add a note" (an empty note removes it) and "Remove" (asks in place: "Remove" or "Keep"), reporting through `onChange(entry)` and `onRemove(entry)`.
- `frontend/src/components/Dialog.jsx` (+ `.css`): the one dialog, a native `<dialog>` opened with `showModal()` when it mounts. Props `label` (its accessible name), `onClose` (called however it closes; the parent then unmounts it), `busy` (refuses closing: the close button is disabled, `closedby="none"`, and `cancel` is refused for browsers without `closedby`; Chrome closes on a second Escape otherwise) and `children`. A full-height sheet on phones, a centred panel from 768 px; it scrolls inside itself and holds the page still. Home, the Log sheet and `LogFlow` use it; other pages' pop-ups are still their own.
- `frontend/src/components/icons.jsx`: the inline SVG icons, all 24-pixel, 1.75 stroke, `currentColor`. No icon package.
- `frontend/src/App.test.jsx`: drives the real `App` at an address set with `window.history.pushState`, faking the server through `api.defaults.adapter`. No mocking library. jsdom has no `showModal`, so the file stubs `showModal` and `close` on `HTMLDialogElement`, and `URL.createObjectURL` to return `blob:<file name>`. A route handler receives the axios config, so a test can read the `FormData` it was sent (`config.data`).

## Testing notes
- Backend tests are integration tests against a real PostgreSQL database: the one in `.env` with `_test` appended (`norms_bucketlist_test`). Never the development database.
- `tests/env.js` (Jest `setupFiles`) points `DATABASE_URL` at it in every test file; `tests/globalSetup.js` runs `prisma migrate deploy` on it, which creates it if missing.
- Each test file starts with `resetDb()` from `tests/helpers.js` (truncates every app table, refuses if the database name doesn't end in `_test`) and creates the rows it needs. No seed, no mocks. `loginAs(role)` gives a logged-in supertest agent; it uses the role as the username, so one per role per file.
- Tests write photos and banners into the temporary folders (`PHOTOS_DIR`, `BANNERS_DIR` from `src/photos.js`), removed after the run; `npm test` creates and deletes nothing under `uploads/`. The seed banners are therefore not served in tests. Inspect stored files through a buffer (`sharp(fs.readFileSync(file))`): sharp keeps files it opened itself locked on Windows, and the app then cannot delete them.
- Files run serially (`maxWorkers: 1`) because they share one database. Requests go straight to `src/app.js` via supertest; nothing listens on a port.
- Seeded login (local dev only): `admin@charlotte.edu` / `admin123`.

## Local environment (this machine)
- PostgreSQL 17 is a portable install, not a service: binaries in `%LOCALAPPDATA%\Programs\PostgreSQL17\pgsql\bin`, data in `%LOCALAPPDATA%\PostgreSQL17\data`. A SessionStart hook in `.claude/settings.local.json` starts it if it is down.
- `.env` (gitignored) holds `DATABASE_URL` and `JWT_SECRET` (at least 32 characters). Both are required.
- npm 11 skips dependency install scripts that aren't approved. If Prisma complains about a missing client after `npm install`, run `npx prisma generate`.
- The owner often has the API (port 3000) and frontend (port 5173) dev servers already running. Do not start a second copy or kill his.

## Git
- Work on the `overhaul` branch only. Never commit to, merge into or push `main`; the lead recommends when, the owner decides.
- The lead pushes `overhaul` to GitHub (a public repository) once the owner has approved a stage, and tags it `stage-<task>` so stages can be compared and returned to. Nothing unapproved is pushed. The developer agent never pushes.
- A task's commit message says what changed, why, what was checked and what was left.
- The developer agent does not commit. The lead commits after review.
- Don't commit `.env`, `.claude/settings.local.json`, or anything a user uploaded.

## Conventions
- async/await, REST naming, role checks on every admin action.
- Request bodies are validated with a zod schema defined next to the route and applied with `validate(schema)`. The handler gets the parsed, trimmed body (emails and usernames lower-cased) and does not re-check it. `validate` also rejects a NUL character anywhere in the body. Messages are for people: "Password must be at least 8 characters".
- Errors go to the error middleware at the end of `src/app.js` (Express 5 forwards rejected promises). Don't wrap a handler in `try/catch` just to log and send a 500; it logs and responds `500 { error: "Server error" }` without a stack trace.
- Attempt limits (`express-rate-limit`, in memory) live in `src/middleware/rateLimits.js`. Counts last for the life of the process (in Jest, for one test file, which has its own module registry), so limiter tests use emails no other test in that file logs in with.
- The login limit is per IP + email on purpose: one person can only lock an account's login from their own network address, and only for 15 minutes.
- A Prisma unique-constraint error (`P2002`) that gets past a handler's own check becomes `409 { error: "Already taken" }` in the error middleware.
- A Prisma "record not found" error (`P2025`, from `update` or `delete` on a missing id) becomes `404 { error: "Not found" }` there too, so handlers do not catch it.
- Routes that take an id put `idParam(name)` after the auth checks; handlers read the number from `req.params` and do not re-check it.
- Every query for "my" data filters on `req.userId`. Never trust an id from the request to decide whose data it is.
- Schema changes: edit `schema.prisma`, then `npx prisma migrate dev --name <descriptive>`, and include the migration folder.
- After a backend change, run the related Jest tests. After a frontend change, run the frontend tests, lint and build. A PostToolUse hook (`.claude/hooks/check-edit.js`) does the per-file check automatically.
- A change in behaviour comes with a test that would have failed before it.

## Quality bar
The owner does not want this to feel machine-generated. Reviews hold code to this as strictly as to correctness.

- The simplest, clearest implementation. Prefer deleting and simplifying to adding.
- No features added for their own sake.
- No abstraction without a second real use.
- No layers or config the app's size does not justify.
- No comments that restate the code.
- No defensive code for cases that cannot happen.
- No generic interface copy and no default-looking design. Copy is short and dry: "Logged.", not "Success! Your submission was received!"
