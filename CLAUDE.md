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
- `src/app.js`: Express app, CORS (any localhost port), `/uploads` static, mounts routes. Exports `app`; does not listen.
- `src/server.js`: requires the app and listens on `PORT` (default 3000). `npm start` runs it.
- `src/routes/`: `authRoutes`, `traditionsDbRoutes` (traditions, submissions, review, suggestions), `feedbackRoutes`.
- `src/controllers/`: `authController.js`, `traditionsDbController.js` (most business logic).
- `src/middleware/auth.js`: `authenticate` (sets `req.userId`, `req.role`) and `requireRole('admin')`. Roles: `student`, `admin`. The `staff` value is still in the schema's `Role` enum but nothing grants it any access.
- `src/middleware/*ImageUpload.js`: multer uploads into `uploads/`.
- `src/config/database.js`: the single shared PrismaClient. Always import this; never `new PrismaClient()`.
- `prisma/schema.prisma`: models User, Traditions, Tag, Tradition_Submissions, Tradition_Suggestions, Feedback, and Notification (no longer used by the app). DB tables are snake_case via `@@map`.
- `frontend/src/pages/`: one page + CSS file per screen. `components/DashboardShell.jsx` is the shared layout.

## Testing notes
- Backend tests are integration tests against a real PostgreSQL database: the one in `.env` with `_test` appended (`norms_bucketlist_test`). Never the development database.
- `tests/env.js` (Jest `setupFiles`) points `DATABASE_URL` at it in every test file; `tests/globalSetup.js` runs `prisma migrate deploy` on it, which creates it if missing.
- Each test file starts with `resetDb()` from `tests/helpers.js` (truncates every app table, refuses if the database name doesn't end in `_test`) and creates the rows it needs. No seed, no mocks. `loginAs(role)` gives a logged-in supertest agent.
- Files run serially (`maxWorkers: 1`) because they share one database. Requests go straight to `src/app.js` via supertest; nothing listens on a port.
- Seeded login (local dev only): `admin@charlotte.edu` / `admin123`.

## Local environment (this machine)
- PostgreSQL 17 is a portable install, not a service: binaries in `%LOCALAPPDATA%\Programs\PostgreSQL17\pgsql\bin`, data in `%LOCALAPPDATA%\PostgreSQL17\data`. A SessionStart hook in `.claude/settings.local.json` starts it if it is down.
- `.env` (gitignored) holds `DATABASE_URL` and `JWT_SECRET`.
- npm 11 skips dependency install scripts that aren't approved. If Prisma complains about a missing client after `npm install`, run `npx prisma generate`.
- The owner often has the API (port 3000) and frontend (port 5173) dev servers already running. Do not start a second copy or kill his.

## Git
- Work on the `overhaul` branch only. Never commit to or merge into `main`; never push.
- The developer agent does not commit. The lead commits after review.
- Don't commit `.env`, `.claude/settings.local.json`, or anything a user uploaded.

## Conventions
- async/await, REST naming, input validated on the server for every endpoint, role checks on every admin action.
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
