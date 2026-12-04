# Norm's Bucket List

UNC Charlotte campus traditions tracker. Students complete traditions and upload photo proof; staff/admin review submissions, suggestions and feedback. Product scope and coding preferences live in `.github/mvp_terms.md`. Read it before adding features.

## Stack
- **Backend** (`src/`): Node + Express 5, CommonJS (`require`). Prisma 6 ORM on PostgreSQL. JWT in an httpOnly `auth_token` cookie.
- **Frontend** (`frontend/`): React 19 + Vite, ES modules, react-router-dom, axios. The API base URL `http://localhost:3000/api` is hardcoded in each page/component.
- **Tests**: Jest in `tests/` (backend only). Vitest is configured in `frontend/` but there are no frontend tests yet.

## Commands (run from repo root)
| Task | Command |
|---|---|
| Backend tests | `npx jest --forceExit` (plain `npm test` passes but never exits: open handles) |
| One test file | `npx jest tests/login.test.js --forceExit` |
| Start API (port 3000) | `npm start` |
| Start frontend (port 5173) | `npm --prefix frontend run dev` |
| Frontend lint | `npm --prefix frontend run lint` |
| Frontend build | `npm --prefix frontend run build` |
| Apply migrations | `npx prisma migrate deploy` |
| New migration after schema change | `npx prisma migrate dev --name <name>` |
| Seed (staff, admin, 18 traditions) | `npx prisma db seed` |
| Regenerate Prisma client | `npx prisma generate` |

## Layout
- `src/index.js`: Express app, CORS (any localhost port), `/uploads` static, mounts routes. Exports `app` (tests start it on a random port).
- `src/routes/`: `authRoutes`, `traditionsDbRoutes` (traditions, submissions, review, suggestions), `feedbackRoutes`, `notificationRoutes`.
- `src/controllers/`: `authController.js`, `traditionsDbController.js` (most business logic).
- `src/middleware/auth.js`: `authenticate` (sets `req.userId`, `req.role`) and `requireRole('admin' | [...])`. Roles: `student`, `staff`, `admin`.
- `src/middleware/*ImageUpload.js`: multer uploads into `uploads/`.
- `src/config/database.js`: the single shared PrismaClient. Always import this; never `new PrismaClient()`.
- `prisma/schema.prisma`: models User, Traditions, Tag, Tradition_Submissions, Tradition_Suggestions, Feedback, Notification. DB tables are snake_case via `@@map`.
- `frontend/src/pages/`: one page + CSS file per screen. `components/DashboardShell.jsx` is the shared layout.

## Testing notes
- Backend tests are integration tests against the **real database in `.env`**. They create and delete users (`works`, `profiletest`, ...).
- `tests/database_access.test.js` expects exactly **18 traditions** (the seed). Re-seed if that count drifts.
- `login.test.js` "existingUser" expects a user `test` / `test@charlotte.edu` to already exist. On a fresh DB it fails once, then passes because the run creates it.
- Seeded logins (local dev only): `staff@charlotte.edu` / `staff123`, `admin@charlotte.edu` / `admin123`.

## Local environment (this machine)
- PostgreSQL 17 is a portable install, not a service: binaries in `%LOCALAPPDATA%\Programs\PostgreSQL17\pgsql\bin`, data in `%LOCALAPPDATA%\PostgreSQL17\data`. A SessionStart hook in `.claude/settings.local.json` starts it if it is down.
- `.env` (gitignored) holds `DATABASE_URL` and `JWT_SECRET`.
- npm 11 skips dependency install scripts that aren't approved. If Prisma complains about a missing client after `npm install`, run `npx prisma generate`.

## Working rules
- After a backend change, run the related Jest tests. After a frontend change, run lint and build. A PostToolUse hook (`.claude/hooks/check-edit.js`) does the per-file check automatically.
- Follow `.github/mvp_terms.md`: async/await, REST naming, routes → controllers separation, input validation and error handling on every endpoint, role checks on staff/admin actions.
- Schema changes: edit `schema.prisma`, then `npx prisma migrate dev --name <descriptive>`, and commit the migration folder.
- Don't commit `.env`, `uploads/` test files, or `.claude/settings.local.json`.
