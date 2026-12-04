# Audit

State of the app at tag `before-overhaul` (commit `c982581`), audited on 2026-12-04 against a local database holding only seed data. The app has never been deployed and has no real users, so nothing here has been exploited.

**How confirmed**

- **Ran**: reproduced against the running app (API on `localhost:3000`).
- **Read**: confirmed by reading the cited lines.
- **Reported**: read by a helper agent, cited lines spot-checked by the lead where marked ✓.

**Severity**

- **Critical**: lets one user act as another or take over accounts.
- **High**: exposes data, or lets a student abuse or break the service.
- **Medium**: wrong behaviour a normal user will hit, or a weakness that needs another flaw to matter.
- **Low**: quality and upkeep.

The roadmap task that resolves each finding is in the last column (see `ROADMAP.md`).

## Security

| # | Finding | Where | Confirmed | Severity | Fixed by |
|---|---|---|---|---|---|
| S1 | **A student can upload a web page as a "photo".** The upload filter trusts the browser-supplied content type and keeps the original file extension. A file named `proof.html` sent as `image/png` is stored and served back as `text/html` from the API's own address. Script in it runs with the viewer's session, so a student could act as any reviewer who opens the file. | `src/middleware/submissionImageUpload.js:28`, `:33-38`; `src/index.js:38-44` | Ran: uploaded `proof.html`, got `200 Content-Type: text/html` | Critical | 1.6 |
| S2 | **Uploaded photos are public.** Anyone with the address can load any student's photo without logging in. File names are a timestamp plus the original name, so they can be guessed. | `src/index.js:38-44` | Ran: `200` with no cookie | High | 1.6 |
| S3 | **Photos keep their embedded location.** Phone photos carry GPS coordinates and device details; the file is stored untouched. | `src/middleware/submissionImageUpload.js:20-31` | Read | High | 1.6 |
| S4 | **No limit on login attempts or sign-ups.** Fifteen wrong passwords in a row were all processed. Sign-up and the 10 MB upload are equally unlimited, so one script can guess passwords, create accounts in bulk, or fill the disk. | `src/routes/authRoutes.js:16`, `:28`; `src/routes/traditionsDbRoutes.js:38-43` | Ran: 15 × `401`, no throttling | High | 1.3 |
| S5 | **Sessions are signed with a known key if the setting is missing.** Without `JWT_SECRET` the app silently uses a string that is public in this repository. Anyone could then mint an admin session. | `src/middleware/auth.js:6`; `src/controllers/authController.js:9` | Read | High | 1.3 |
| S6 | **Sign-up accepts any password and any graduation year.** The 6-character minimum and the year range exist only in the browser. The API created an account with password `1` and graduation year `1`. | `src/controllers/authController.js:41-48`, `:76` | Ran: `201` | High | 1.3 |
| S7 | **A public route creates a database table.** `GET /db` runs `CREATE TABLE` and an insert for any visitor, and on failure prints the connection string with only the password masked. | `src/index.js:68-105` | Ran: `200` with no cookie | High | 1.2 |
| S8 | **Errors leak server internals.** There is no error handler, so malformed JSON or a blocked origin returns an HTML stack trace with full file paths. | `src/index.js` (no handler; CORS throw at `:26`) | Ran: stack trace in response body | Medium | 1.3 |
| S9 | **Role and account changes do not end sessions.** The role is read from the 7-day token, not the database. A deleted or demoted account keeps its access until the token expires, and changing a password does not sign out other devices. | `src/middleware/auth.js:34-35`; `src/controllers/authController.js:440-477` | Read | Medium | 1.3 |
| S10 | **The same email can register twice.** Emails are compared case-sensitively, so `Name@charlotte.edu` and `name@charlotte.edu` are two accounts. | `src/controllers/authController.js:46-62` | Ran: second sign-up `201` | Medium | 1.3 |
| S11 | **The profile photo field accepts any text.** It stores up to 2 MB of anything, including a link to another site. That link then loads in the browser of whoever views the profile, which reveals their address to that site. | `src/controllers/authController.js:398-407` | Ran: external URL stored, `200` | Medium | 1.6 |
| S12 | **Text fields have no server-side length limit.** A 1 MB suggestion was accepted. Over-length names and usernames reach the database and fail as a `500`. | `src/controllers/traditionsDbController.js:755-777`; `src/controllers/authController.js:36-108` | Ran: `201` for 1 MB; `500` for long username | Medium | 1.3, 1.5 |
| S13 | **Production cookie settings invite cross-site requests.** In production the cookie is `SameSite=None`, and there is no request-forgery protection. The upload endpoint accepts a plain form post, so another site could submit on a logged-in student's behalf. | `src/controllers/authController.js:11-23` | Read (production mode not run) | Medium | 3.1 |
| S14 | **No standard security headers.** No `helmet`, and `X-Powered-By: Express` is sent. | `src/index.js` | Ran: headers inspected | Low | 1.3 |
| S15 | **Known-vulnerable dependencies.** `npm audit` reports 10 advisories in the backend (1 critical, 8 high) and 25 in the frontend toolchain (1 critical, 17 high). Most have a non-breaking fix. | `package-lock.json`, `frontend/package-lock.json` | Ran: `npm audit` | Medium | 1.1 |
| S16 | **The public repository contains uploaded photos.** `uploads/` is tracked: 23 tradition banners and 11 test submissions. The names suggest test images, but student uploads must never land in git. | `uploads/` (34 tracked files) | Ran: `git ls-files uploads` | Medium | 1.6 |

Authorization itself held up. A student session got `403` on every staff and admin endpoint tried, and every "my data" query filters on the session's user id. No endpoint was found that returns or changes another student's records.

## Correctness

| # | Finding | Where | Confirmed | Severity | Fixed by |
|---|---|---|---|---|---|
| C1 | **Logout does not log out on three pages.** It only navigates to the login screen; the session stays valid. | `frontend/src/pages/Feedback.jsx:82-84`, `Notifications.jsx:128-130`, `AdminFeedback.jsx:131-133` | Reported ✓ | High | 2.1 |
| C2 | **The Help page's issue form sends nothing**, then tells the student it was submitted. | `frontend/src/pages/Help.jsx:96-97` | Reported ✓ | High | 1.2 |
| C3 | **Sign-up fails with a server error on bad input** instead of a message: non-numeric graduation year, over-length username, or a non-text email. | `src/controllers/authController.js:46`, `:76` | Ran: three `500`s | Medium | 1.3 |
| C4 | **Rejected uploads leave files behind.** The file is written before the request is checked, so a refused submission still stores its photo. | `src/routes/traditionsDbRoutes.js:38-43`; `src/controllers/traditionsDbController.js:367-408` | Ran: file count 12 → 13 on a `409` | Medium | 1.6 |
| C5 | **Double submissions are possible.** "One open submission per tradition" is checked in code and not enforced by the database, so two quick requests both succeed. | `src/controllers/traditionsDbController.js:391-408`; `prisma/schema.prisma:33-49` | Read | Medium | 1.5 |
| C6 | **Deleting a tradition erases every student's submissions for it** without warning, and in three separate steps that can half-finish. | `src/controllers/traditionsDbController.js:268-306`; `frontend/src/pages/ManageTraditions.jsx:262` | Read | High | 1.5 |
| C7 | **Retired traditions cannot be managed.** The admin list uses the public search, which hides inactive ones, and nothing in the UI sets `is_active`. | `src/controllers/traditionsDbController.js:85`; `frontend/src/pages/ManageTraditions.jsx:75` | Read | Medium | 2.7 |
| C8 | **The detail window loses its title and status at tablet width.** At 800 px only the banner, tags and description showed. | `frontend/src/pages/Home.jsx:385-503`, `Home.css` | Ran: screenshot at 800 px | Medium | 2.4 |

## Code quality

| # | Finding | Where | Confirmed | Severity | Fixed by |
|---|---|---|---|---|---|
| Q1 | **The API address is hardcoded 22 times in 16 files** under four different names, so the app cannot run anywhere but one laptop. | `frontend/src/**` (e.g. `Home.jsx:41`, `DashboardShell.jsx:7`) | Ran: grep | High | 2.1 |
| Q2 | **Every page re-implements login checking, logout, date formatting and image-address handling.** Three of the copies have drifted into bugs (C1). | `frontend/src/pages/*.jsx` | Reported ✓ | Medium | 2.1 |
| Q3 | **One 1,241-line controller holds five unrelated features**, with the same try/catch and "is the id valid" block repeated in every function. | `src/controllers/traditionsDbController.js` | Read | Medium | 1.4 |
| Q4 | **Defensive code for a case that cannot happen.** `getSubmissionModel()` guesses between three model names and nine call sites handle it being missing. | `src/controllers/traditionsDbController.js:16-22` | Read | Low | 1.4 |
| Q5 | **Two fields say the same thing.** Submissions carry both `approved` and `status`; traditions carry both `category` and tags. | `prisma/schema.prisma:41-42`, `:177` | Read | Low | 1.5 |
| Q6 | **4,552 lines of CSS with no shared values.** Three different greens, eight breakpoints, and class names such as `.message` and `.loading` defined differently in several files, so which one wins depends on import order. | `frontend/src/pages/*.css` | Reported ✓ (line count) | Medium | 2.1–2.8 |
| Q7 | **Starter-template and demo leftovers.** Vite template styles still set a dark colour scheme and global button styles; the page title is "frontend"; jQuery and jQuery UI load from a CDN for one accordion; `src/hello.js`, `src/sum.js` and a destructive `scripts/resetTraditions.js` remain. | `frontend/src/index.css`, `App.css`, `frontend/index.html:7-16`, `src/`, `scripts/` | Reported ✓ | Low | 1.2, 2.8 |
| Q8 | **Lint fails.** 10 errors and 5 warnings, mostly unused variables and incomplete effect dependencies. | `frontend/` | Ran: `npm --prefix frontend run lint` | Low | 2.8 |

## Reliability and performance

| # | Finding | Where | Confirmed | Severity | Fixed by |
|---|---|---|---|---|---|
| R1 | **The server starts when the app file is merely imported**, which is why the test run never exits on its own. | `src/index.js:107` | Ran: tests need `--forceExit` | Medium | 1.1 |
| R2 | **The landing page downloads a 14.8 MB photo** and five font families before it looks right. On a phone connection that is many seconds. | `frontend/src/assets/homepage/homeBackground3.jpg`; `frontend/src/pages/Landing.css:1` | Ran: build output | High | 2.8 |
| R3 | **Photos are served at full size with caching switched off.** Every grid view re-downloads every original, up to 10 MB each. | `src/index.js:38-44` | Read | High | 1.6 |
| R4 | **Profile photos live inside the user record** as up to 2 MB of text, returned by the "who am I" call on every page load. | `src/controllers/authController.js:398-407`, `:305-332` | Read | Medium | 1.6 |
| R5 | **Search sends a request on every keystroke** with no delay; a slow earlier answer can overwrite a newer one in the admin list. | `frontend/src/pages/Home.jsx:136-156`; `ManageTraditions.jsx:125-128` | Read | Low | 2.3 |
| R6 | **No backups, no deployment configuration, no health check.** | repository | Read | Medium | 3.2 |

## Accessibility

| # | Finding | Where | Confirmed | Severity | Fixed by |
|---|---|---|---|---|---|
| A1 | **No pop-up window is announced or keyboard-safe.** None has a dialog role, traps focus, returns focus on close, or closes on Escape. | all eight modals, e.g. `frontend/src/pages/Home.jsx:386` | Ran: grep finds 0 `role="dialog"` | High | 2.2 |
| A2 | **The tag filter needs ctrl-click**, which does not exist on a phone and is awkward with a keyboard. | `frontend/src/pages/Home.jsx:260-286` | Ran: used it | High | 2.3 |
| A3 | **Status is shown by colour or emoji alone** in several lists, and most success and error messages are not announced to screen readers. | e.g. `Notifications.jsx:193-196`, `Feedback.jsx:134` | Reported | Medium | 2.2–2.7 |
| A4 | **Heading structure is inconsistent.** Some pages have no main heading. | `CompletedTraditions.jsx:74`, `ManageTraditions.jsx:347` | Reported | Low | 2.3–2.7 |

## Tests

| # | Finding | Where | Confirmed | Severity | Fixed by |
|---|---|---|---|---|---|
| T1 | **Tests run against the development database** and leave users behind; one test only passes on its second run on a fresh database. | `tests/login.test.js`, `tests/profile.test.js` | Ran | Medium | 1.1 |
| T2 | **Two tests cannot fail.** One asserts on an un-awaited promise; one has no assertion at all. | `tests/database_access.test.js:57-61`, `:78-93` | Read | Medium | 1.1 |
| T3 | **The core of the app is untested.** Nothing covers submitting, uploads, role checks beyond "not logged in", feedback or suggestions. There are no frontend tests. | `tests/` | Read | High | 1.1 onward |

## Findings in code that is being parked

These were found in staff review, staff accounts and notifications. That code leaves the running app in task 1.2, so they are recorded for whoever restores it, not scheduled.

- Deleting a staff account that has any history fails, because related records block the delete. `prisma/schema.prisma:35-86`. Reported, inferred.
- Students never see why a submission was denied on their profile; the endpoint omits the comment. `src/controllers/traditionsDbController.js:730-742`. Reported ✓.
- Denying requires a comment only in the browser; the API accepts a bare deny. `src/controllers/traditionsDbController.js:607-614`. Read.
- Approving a suggestion creates no tradition. `src/controllers/traditionsDbController.js:837-874`. Read.
- Staff avatars break in the review window; the image address is built wrongly. `frontend/src/pages/PendingTraditions.jsx:456`. Reported.
- Feedback status can be set to "Responded" with no response. `frontend/src/pages/AdminFeedback.jsx:175-183`. Reported.
- The dashboard's Feedback Inbox card links to the student form. `frontend/src/pages/StaffDashboard.jsx:94`. Reported.
- Tradition banner uploads accept SVG, which can carry script. `src/middleware/traditionImageUpload.js:23`. Read. This one is fixed anyway by 1.6, since admins still upload banners.
