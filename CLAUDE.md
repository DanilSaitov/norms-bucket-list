# Norm's Bucket List

UNC Charlotte campus-traditions app. It is mid-overhaul: from a capstone project with staff-approved submissions to a self-managed bucket list where a student logs a tradition with a photo and it is done. Phone-first web app now, Android app later.

Read before working:

- `docs/ROADMAP.md`: the plan and what has landed.
- `docs/FEATURES.md`: what the app must keep doing, and what is deliberately parked or dropped.
- `docs/DESIGN.md`: how it should look and feel.
- `docs/LEAD.md`: how the lead/developer loop runs.

## Stack
- **Backend** (`src/`): Node + Express 5, CommonJS (`require`). Prisma 6 on PostgreSQL. JWT in an httpOnly `auth_token` cookie.
- **Frontend** (`frontend/`): React 19 + Vite, ES modules, react-router-dom, axios. The API base URL `http://localhost:3000/api` is still hardcoded in each page; roadmap task 2.1 removes that.
- **Tests**: Jest in `tests/` (backend). Vitest is configured in `frontend/` with no tests yet.

## Commands (run from repo root)
| Task | Command |
|---|---|
| Backend tests | `npm test` |
| One test file | `npx jest tests/auth.test.js` |
| Start API (port 3000) | `npm start` |
| Start frontend (port 5173) | `npm --prefix frontend run dev` |
| Frontend lint | `npm --prefix frontend run lint` |
| Frontend build | `npm --prefix frontend run build` |
| Apply migrations | `npx prisma migrate deploy` |
| New migration after schema change | `npx prisma migrate dev --name <name>` |
| Seed (admin, 18 traditions) | `npx prisma db seed` |
| Regenerate Prisma client | `npx prisma generate` |

## Layout
- `src/app.js`: Express app: helmet, CORS (any localhost port), `/uploads` static (the one place with `Cross-Origin-Resource-Policy: cross-origin`, so the interface can load images), routes, then the JSON 404 for `/api` and the error middleware. Exports `app`; does not listen.
- `src/server.js`: requires the app and listens on `PORT` (default 3000). `npm start` runs it.
- `src/routes/` and `src/controllers/`: one pair per subject, `auth`, `traditions`, `entries`, `suggestions`, `feedback`. A routes file holds paths, middleware and zod schemas; its controller holds the handlers. Suggestions live under `/api/traditions/suggestions`, so `app.js` mounts the suggestions router on that prefix before the traditions router.
- Routes: `/api/auth` (sign-up, login, logout, `me`, password); `/api/traditions` (public active list with `?search=` and `?tags=`, `tags`; admin: `all` including retired, create, `PATCH /:traditionId` which also retires and restores with `is_active`, `upload-image`; traditions are never deleted); `/api/entries` (the caller's own entries: list, create, `PATCH`, `DELETE`; multipart with a `photo` file and an optional `note`); `/api/traditions/suggestions`; `/api/feedback`.
- `src/middleware/auth.js`: reads `JWT_SECRET` (the app throws at startup if it is missing or under 32 characters), `signToken(userId, sessionVersion)`, `authenticate` (loads the user on every request and sets `req.userId`, `req.role` from the database; 401 if the account is gone or the token's `ver` is not the user's current `session_version`) and `requireRole(role)`, which takes a single role string (in practice `'admin'`). Roles: `student`, `admin`. Login signs the `session_version` read in the same query as the password hash; `changePassword` increments it in the same `update` that stores the new hash and gives the current session a fresh cookie with the new value, so every other session, including a login racing the change, is cut off.
- `src/middleware/validate.js`: `validate(schema)` runs a zod schema on `req.body`.
- `src/middleware/idParam.js`: `idParam('traditionId')` responds 400 unless the route parameter is a positive integer that fits Postgres INT4 (at most 2147483647, `idParam.MAX_ID`), and replaces it in `req.params` with the number.
- `src/middleware/rateLimits.js`: the login, sign-up and upload attempt limits, as constants at the top.
- `src/middleware/traditionImageUpload.js` and `entryPhotoUpload.js`: multer uploads into `uploads/traditions/` and `uploads/submissions/`. The entry form is capped (one file, a few small fields) so an oversized form is a 400 before it is buffered.
- `src/config/database.js`: the single shared PrismaClient. Always import this; never `new PrismaClient()`.
- `prisma/schema.prisma`: models User, Tradition, Tag, Entry, Suggestion, Feedback. DB tables are snake_case via `@@map`. An Entry is one student's log of one tradition (`@@unique([user_id, tradition_id])`): it exists or it does not, with no status. Deleting a user deletes their entries, suggestions and feedback; a tradition with entries cannot be deleted, only retired.
- `prisma/migrations/`: one baseline migration (`init`); later schema changes add migrations on top of it.
- `prisma/seed.js`: the admin user and the owner's 18 traditions. Their titles, descriptions, tags and images are his text: do not edit them. Re-running the seed skips traditions whose title already exists.
- `frontend/src/pages/`: one page + CSS file per screen. `components/DashboardShell.jsx` is the shared layout.

## Testing notes
- Backend tests are integration tests against a real PostgreSQL database: the one in `.env` with `_test` appended (`norms_bucketlist_test`). Never the development database.
- `tests/env.js` (Jest `setupFiles`) points `DATABASE_URL` at it in every test file; `tests/globalSetup.js` runs `prisma migrate deploy` on it, which creates it if missing.
- Each test file starts with `resetDb()` from `tests/helpers.js` (truncates every app table, refuses if the database name doesn't end in `_test`) and creates the rows it needs. No seed, no mocks. `loginAs(role)` gives a logged-in supertest agent; it uses the role as the username, so one per role per file.
- Tests that upload files give them a recognisable name and delete them in `afterAll`; a run leaves nothing new under `uploads/`.
- Files run serially (`maxWorkers: 1`) because they share one database. Requests go straight to `src/app.js` via supertest; nothing listens on a port.
- Seeded login (local dev only): `admin@charlotte.edu` / `admin123`.

## Local environment (this machine)
- PostgreSQL 17 is a portable install, not a service: binaries in `%LOCALAPPDATA%\Programs\PostgreSQL17\pgsql\bin`, data in `%LOCALAPPDATA%\PostgreSQL17\data`. A SessionStart hook in `.claude/settings.local.json` starts it if it is down.
- `.env` (gitignored) holds `DATABASE_URL` and `JWT_SECRET` (at least 32 characters). Both are required.
- npm 11 skips dependency install scripts that aren't approved. If Prisma complains about a missing client after `npm install`, run `npx prisma generate`.
- The owner often has the API (port 3000) and frontend (port 5173) dev servers already running. Do not start a second copy or kill his.

## Git
- Work on the `overhaul` branch only. Never commit to or merge into `main`; never push.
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
- After a backend change, run the related Jest tests. After a frontend change, run lint and build. A PostToolUse hook (`.claude/hooks/check-edit.js`) does the per-file check automatically.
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
