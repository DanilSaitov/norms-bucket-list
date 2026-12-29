# Roadmap

**Status: approved by Danil on 2026-12-04.**

## Progress

Tasks are listed here as they land, newest last.

- **1.1 Test harness** (2026-12-04). `npm test` runs 29 tests against `norms_bucketlist_test`, exits on its own, and never touches the development database. Frontend dependency advisories went from 25 to 0; backend from 26 to 22. The 4 remaining high-severity ones need Prisma 7 and are deferred to task 3.1.
- **1.2 Park and prune** (2026-12-04). Notifications, staff accounts, the staff role, feedback responses, the Help page, demo routes and jQuery are gone (about 2,700 lines). Every admin route is admin-only. The review queue stays until 1.5. Independent review found no defects. See `PARKED.md`.
- **1.3 Harden accounts** (2026-12-04). Server-side validation on accounts, suggestions and feedback; attempt limits on login, sign-up and uploads; sessions follow the account (deleted or demoted users lose access at once); the app refuses to start without a 32-character `JWT_SECRET`; JSON-only errors; security headers. An independent security review led to one correction round (ten fixes). 63 tests. Known trade-off: ten wrong passwords lock an account's login for 15 minutes from that network address only. Left for later tasks: other sessions surviving a password change (1.5), upload handling (1.6), `trust proxy` for per-IP limits behind a host's proxy (3.1).
- **1.4 Split the controller** (2026-12-04). One routes file and one controller file per subject (auth, traditions, submissions, suggestions, feedback); no file over 250 lines; the repeated try/catch and id checks are gone. Behaviour unchanged, proven by 27 new tests written first. 90 tests.
- **1.5 New data model** (2026-12-07). Submissions and the review queue are gone; a student has entries (one per tradition, with a photo and optional note) that are complete on creation and theirs to edit or delete. One baseline migration; traditions are retired, not deleted; `category` and the staff role are out of the schema. A password change ends the account's other sessions through a per-account `session_version` in the token. The local databases were rebuilt; the 18 traditions were checked against a snapshot in `backups/` (gitignored). Independent review led to one correction round: the session cut-off (a racing old-password login survived the first design), a cap on multipart form size, ids above INT4, and missing admin-route tests. 123 tests. Left for 1.6: entry photos still use the old upload code and the public `uploads/submissions/` folder; `/uploads/traditions/..` passes the banner path check; banner upload has no form-size cap.
- **1.6 Photo pipeline** (2026-12-07). `src/photos.js` is the only code that touches image files. Every upload is decoded by sharp and stored as a re-encoded WebP (plus a 400 px thumbnail) under a server-chosen UUID, with no EXIF, GPS, ICC or XMP; only JPEG, PNG, WebP and GIF are accepted, capped at 10 MB and 50 megapixels. Entry photos and avatars are served only to their owner through `GET /api/photos/:name`; avatars moved out of the user record (`User.avatar`, second migration). Banners are re-encoded too and stay public. Student uploads are out of git. Independent review led to one correction round: a decode memory bomb, orphan files from concurrent replacements, tests writing into the real banner folder. 151 tests. Known: iPhone HEIC is refused (phones normally hand the browser a JPEG). Left for 3.1: CORS still allows any localhost origin with credentials and the production cookie is `SameSite=None`; tighten both, and revisit `Cross-Origin-Resource-Policy: same-site` on photos, when the app is served from one origin. Left for 3.4: deleting an account must delete its photo files.
- **2.1 Interface foundations** (2026-12-07). One API client using relative addresses (Vite proxies to the API in development), one session, one route guard, and logout owned by the shell, which fixes the two pages where it only changed screens. Unknown addresses go to the landing page. The first frontend tests (18); lint is down from 11 problems to 1 warning. Independent review led to one correction round: a tab kept showing one account after another signed in elsewhere, and late replies could undo a login or logout. Left for 2.2: a failed logout is silent. For reviewing on a real phone: the server refuses writes from a network address (`Origin not allowed`), and behind the proxy every device shares one address for attempt limits.
- **2.2 Design tokens and first screens** (2026-12-08). **Built; waiting for Danil's approval on his phone. No further screens until he gives it.** Tokens and a light base replace the template styles; a bottom tab bar replaces the sidebar; one native dialog; new landing (about 307 KB, from 14.8 MB for the photo alone), login, sign-up and home cards with a Done mark. Log out moved to Profile and a failed one now says so. Weekly Featured is gone. The dev proxy lets a phone on the same network use `--host`. Independent review found nothing significant; one small correction (wrong empty messages on home). 27 frontend tests. Left for 2.4: closing the dialog mid-upload loses sight of the upload (reopening and resubmitting gets "Already taken"). Noticed: the tradition banners are small (about 225 to 320 px wide) and look soft on large cards.
- **2.3 Traditions list** (2026-12-08). Done ahead of the checkpoint, after the lead re-reviewed 2.2 and found the home screen undersold the design; **Danil's approval of 2.2 and 2.3 together is still pending.** "x of 18 done" with a slim bar, tag chips that scroll sideways, tags shown as words ("On campus"), a border so cards stand apart, and the list is fetched once and filtered in the page (R5). 35 frontend tests. Noticed: 17 of the 18 traditions carry `oncampus`, so that chip barely filters.
- **Design checkpoint, first look** (2026-12-22). Danil looked at 2.2 and 2.3 in the browser: better, but still basic and a little unpolished; it should look like a good, modern app. Not approved yet. Before 2.4 he wants to explore other looks; three home-screen directions are drawn in `docs/design-options.html` (uncommitted, still pictures). His other points: it is not obvious that the tag chips scroll sideways (to fix with whichever direction is chosen); editing and removing a logged photo is missing (already in 2.4); he wants a recap of all his photos (new task 2.6, below).
- **Direction chosen** (2026-12-22). After three rounds of mock-ups Danil picked "Collection" (B1): green header with a gold ring, search with a filter button, All / To do / Done, two-column tiles, and a bottom bar with a camera button for Log. It is written up in `DESIGN.md`. Next: task 2.3b rebuilds the shell and home screen to it; 2.4 then adds the Log sheet and the moment after logging.

- **2.3b Collection home** (2026-12-22). The shell and home screen rebuilt to the chosen direction: green header with a gold ring and "x to go", search with a filter button that opens the tags in a dialog (the chip row is gone), an All / To do / Done switch with counts, tiles (two, three or four across) that are grey until done and then show the student's own photo, and a camera Log button in the bar that lists what is left and opens the chosen tradition. Inter and a condensed Archivo are served by the app; the landing page is about 443 KB by the build's figures (was 307). One correction round for the computer-width header and switch. 42 frontend tests. Test student `designcheck2@charlotte.edu` is in the dev database. Noticed: the Log label sits a few pixels above the other tab labels on a phone; between 768 and 959 px the top bar hides tab icons to fit. Left for 2.4: camera-first logging from the Log list, the moment after logging (drop-in with a gold burst, see `DESIGN.md`), edit and remove.

- **2.4 Logging** (2026-12-22). A row in the Log list, or "Add photo" on a tradition, opens the phone's camera-or-library chooser; the student then sees the photo with an optional note before "Log it". The dialog cannot be closed mid-upload and a failed upload keeps the photo for another try, which closes the issue left from 2.2. After logging, the chosen moment plays: photo drops in, gold check and burst, "Logged.", the count rolls, a dot fills; still for people who ask for less motion. A logged entry can have its photo replaced, its note edited or emptied, and be removed after an in-place question. No backend change. 51 frontend tests. Not checked: a real phone's chooser, Safari, and the animation at full speed (the review pane slows it; it was checked step by step and by end state). Noticed: if the entries request fails on home, the moment would say "Tradition 1 of n"; `ManageTraditions.jsx` never revokes its object URLs (2.8).

- **2.5 Profile** (2026-12-22). **Its layout was rejected and replaced by 2.5b; the screens' behaviour carried over.** One page replaces the old Profile and Completed: green header with avatar, name, username and class; one line of numbers ("7 of 18 done · first one Sep 3, 2026"); a grid of the student's own photos, newest first, each opening with the replace, note and remove actions from 2.4; then rows for Edit details, Change password, Suggest a tradition, Send feedback and Log out. The student bar is now Traditions, Log, Profile. The admin sees the header and rows only. Independent review found nothing that had to be fixed; one correction round took its suggestions: Edit details sends only changed fields (a student whose class year has passed could not save anything before), the account dialogs cannot be closed mid-request, focus is kept after a removal, and a failed load says so. No backend change. 69 frontend tests. Not checked in a browser: a successful password change (automated test only, so the test account keeps its password). Noticed: the server still refuses a graduation year in the past at sign-up and when the year itself is edited; dialog padding is repeated in four stylesheets (2.9).

- **2.5b Profile as flat rows** (2026-12-22). **Approved by Danil on 2026-12-23; pushed and tagged `stage-2.5`.** Danil rejected 2.5's layout (the grid on the profile grows without limit; options in a white floating box) and chose this from mock-ups. The profile fits one small-phone screen: tighter green header, one line "7 done · 11 to go · started Sep 2026", flat rows under Your traditions, Account and Help us, then Log out. Each row opens a routed screen with a back arrow: Photos (grid by month), a photo (large, with replace, note and remove as rows), Edit details, Change password. The entry actions on home use the same rows. Independent review found one regression, fixed in a correction round: full screens no longer blocked the bar during a request, so a password change could finish unseen; the bar is now inert while a request is out and nothing navigates or focuses after a screen is left. Also: focus lands on each screen's title, counts no longer disagree when a tradition is retired, bottom room under the Log button. No backend change. 80 frontend tests. No Recap row until 2.6. Not checked in a browser: a successful password change, the phone's hardware back button. Noticed: Suggest and Feedback are still boxed pages (2.7); `inert` is asserted by attribute only, since jsdom does not implement it.

- **2.5c White page** (2026-12-22). **Approved by Danil on 2026-12-23; pushed and tagged `stage-2.5`.** The page is white, not cream. The bar is the same white, set apart by a line and a shadow (the one shadow in the design), and the current tab has a pale green pill behind its icon in place of the old marker line. Lighter hairlines on white, a cream tint where the old page colour was doing the work (read-only email, switch track, photo letterbox). A token change: 80 tests unchanged. Every screen was looked at at 375 and 1280 px by the developer; home and profile by the lead. Not seen: the log flow's photo step, the tinted letterbox (the test photo fills its frame), admin cards with real data, focus rings on the pills. Noticed: the Log label sits about 12 px above the other tab labels on phones (it did before); Suggest, Feedback and the admin pages keep their old boxes until 2.7 and 2.8.

- **2.5d Grey bar** (2026-12-22). **Approved by Danil on 2026-12-23; pushed and tagged `stage-2.5`.** Danil saw 2.5c's white bar with a shadow and the raised camera button in the app and rejected both. The bar is now the light grey of the switch track with a line and no shadow; Log is an ordinary tab (outline camera, label) in the middle on phones and at the right end of the top bar. The bar shadows are gone, so the switch has the only shadow. 80 tests unchanged. Developer measured the three labels on one baseline, the admin's five tabs fitting at 375 px, /profile not scrolling at 375 x 667, and Log opening by tap and keyboard; lead looked at home at 375 and 1280 px. Not checked: a real phone's safe area, widths between 960 and 1279 px.

- **2.6 Collage** (2026-12-23). **Approved by Danil on 2026-12-23; pushed and tagged `stage-2.6`.** `/profile/collage`, student-only, from a new Collage row on the profile: a corkboard titled with the student's first name, every photo pinned oldest first as a tilted print with a handwritten caption (Caveat, requested only on this screen), two across up to four photos and three after, growing downward. A print opens the photo, date and note read-only. Empty: one pinned note. 87 tests (7 new). Developer saw it at 0 (faked in the browser), 2 and 9 photos at 375 px and at 768 and 1280 px; lead saw the profile at 375 x 667 and the board with 2. Not checked: a real phone, Safari, a long first name beside the count, the font check on a production build.

- **2.7 Suggest and Feedback** (2026-12-23). **Approved by Danil on 2026-12-23; pushed and tagged `stage-2.7`.** Both rewritten as profile screens in one file, `HelpUs.jsx`: back arrow, title, one line, two fields, Send; "Sent." on success, the server's message on failure, controls and bar held while a request is out. The old pages and 387 lines of their CSS are deleted; the form layout Account used moved to `index.css` as `.screen-form` and `.form-done`. Character counters dropped. 95 tests (8 new). Feedback keeps its subject: one box needs the column removed, which Danil approved on 2026-12-23 for 2.8. Left: the Profile tab is not highlighted on `/suggest` and `/feedback` (they are not under `/profile`); two "Test, ignore" rows from the test student are in the development database; AdminFeedback.css still has global `.message` rules, for 2.8.

- **2.8a Admin, the traditions** (2026-12-23). **Approved by Danil on 2026-12-28; pushed and tagged `stage-2.8`.** `/admin` is the list of traditions (search, tags, Seasonal and Retired marks, retired last); `/admin/traditions/new` and `/admin/traditions/:id` add and edit (banner, name, description, tags, seasonal) and retire or restore, asking before a retire. The dashboard of cards and the old Manage Traditions page are deleted. Admin tabs: Traditions, Suggestions, Feedback, Profile. Frontend only. Independent review: nothing must-fix; one correction round (no repeat upload on a retried save, one load message, focus after Keep and after failures, also on a student's Remove). 128 tests. The owner's 18 traditions and 23 banner files verified unchanged; the test tradition was removed. Also: the Suggest lead line is now Danil's wording. Left: a banner uploaded for a save that then fails, or replaced by an edit, stays on disk (no clean-up of banners on the server); a new screen keeps the previous scroll position; the tab for an address with a trailing slash is not marked.

- **2.8b Admin, the inbox** (2026-12-23). **Approved by Danil on 2026-12-28; pushed and tagged `stage-2.8`.** One `/admin/inbox` for suggestions and feedback (New / All, newest first), a screen for each item, "Turn into a tradition" (the new-tradition form filled in; saving creates the tradition and approves the suggestion in one transaction), "Dismiss", read-on-open and "Mark as unread". Admin tabs: Traditions, Inbox, Profile. Feedback is one message box: migration `feedback_message_only` drops `feedback.subject` (approved by Danil; backup `backups/norms_bucketlist-2026-12-23-before-2.8b.sql`). The review endpoint only dismisses, and only a pending suggestion. The two old admin pages are deleted. Independent review: nothing must-fix; one correction round (dismiss racing a create, "Already handled.", Mark as unread waiting for the read request) and a round fixing timing-dependent tests. 172 backend tests, 157 frontend, lint clean. The 18 traditions and 23 banners verified unchanged. Left: `suggestions.admin_comment` is a column nothing writes; a dismiss of a suggestion handled elsewhere says "Not found"; one older Home test has the same timing pattern; "Test, ignore" rows are in the development database.

- **2.9 Clean-up** (2026-12-28). **Approved by Danil on 2026-12-28; pushed and tagged `stage-2.9`.** Migration `drop_suggestion_admin_comment` drops the column nothing wrote (approved by Danil; backup `backups/norms_bucketlist-2026-12-28-before-2.9.sql`). A banner replaced by an edit is deleted, only if it is an uploaded `<uuid>.webp` no other tradition uses; the seeded banners cannot match. A new screen starts at the top. The Profile tab stays current on Suggest and Feedback. A dismiss of a suggestion handled elsewhere says "Already handled.". The three in-place asks share `.ask` and `.button-danger`. An inbox row keeps its date when the name is long. The Vite template README and the mock-up page are deleted; the six "Test, ignore" suggestions and feedback are removed from the development database. Independent review: nothing must-fix, no correction round. 175 backend tests, 162 frontend, lint clean, build passes. The 18 traditions and 23 banners verified unchanged. Left: a banner uploaded for a save that fails or is abandoned stays on disk; a hand-made admin request racing a replacement, or naming a banner in another letter case, could delete an uploaded banner still in use (never a seeded one); after "Already handled." the screen still shows the suggestion as pending; one frontend test failed once in the developer's seven runs, name not captured, and not again in 28 further runs; on `/admin` the back button returns to the top because the list loads after the browser restores the position.

- **2.10 Fixes from the pull request's review** (2026-12-28). **Asked for by Danil before the merge; pushed to the pull request.** An automated reviewer left six comments and ran out of budget; a second reviewer read the sensitive files it never reached. Fixed: a private photo is now `private, no-cache`, so the ownership check runs before every use (the reviewer's `Vary: Cookie` was tried and replaced: it evicts nothing and the in-memory image cache ignores it); a password change writes only if the hash is still the one checked, the loser of two at once getting 409 and no cookie; wrong current passwords are limited per address and user, like login; only a 401 from `/auth/me` signs out, other failures keep a known user or show "Couldn't reach the server." with Try again; login and sign-up forget the user known before; a saved user reaches the session only while that account is signed in; a late first read of entries no longer undoes a log, and a failed one fails Home; a suggestion's title is at most 120 characters; sign-up accepts the email in any letter case. Independent review of the fixes: nothing must-fix; two correction rounds. 179 backend tests, 174 frontend, lint clean, build passes. Not checked: a normal browser revalidating a photo with a 304 (the pane refetched in full each time); the limit from two addresses (tests have one). Left for Phase 3, as choices about the live app: sign-up reveals whether an email is registered and failed sign-ups are not limited; one 30-per-hour budget covers every photo action and note edit and counts refused requests; logout clears the cookie but does not end a copied token; the 10 MB cap may refuse a large phone photo before the pixel cap applies. Also left: Home says "Couldn't load the traditions." when the entries failed, with no retry; suggestions already longer than 120 characters fail on save when turned into a tradition; the two concurrent password tests rely on both requests reading before either writes.

- **Phase 2 done; merged into `main`** (2026-12-28). Danil decided the merge. GitHub accepts changes to `main` only through a reviewed pull request, so `overhaul` went up as one (number 23), which he merged the same day with 2.10 in it; `main` had not moved since the overhaul began.

- **3.1 One deployable service** (2026-12-29). **Approved by Danil on 2026-12-29; pushed and tagged `stage-3.1`.** `npm run build` builds the website and `npm start` serves it and the API from one port: hashed assets cached for a year, the page never cached, the page for any screen's address, a JSON 404 for everything else. The login cookie is `SameSite=Lax` everywhere and `Secure` in production (S13). The CORS middleware is gone; in its place the server refuses any request that changes something and names another origin, which also covers a sibling address on the same domain, where the cookie setting alone does not. Banners and photos are same-origin only. `TRUST_PROXY` gives the number of proxies in front of the app, so per-address limits see the student's address. `.env.example` lists the five settings. A web app manifest makes the site installable; its icon is the current favicon as a placeholder. **Prisma stays on 6.19** (see the note under Phase 3). Independent review: nothing exploitable from an unrelated site; one correction round (the origin check, a malformed address giving a 500, missing files answered with the page, proxy test gaps, and an `npm audit fix` that churned 85 test-tool packages, undone). 211 backend tests, 174 frontend, lint clean, build passes; the production build was used in the browser on port 3100 by the developer and the lead (sign in, log with a photo, remove, log out). The 18 traditions and 23 banners verified unchanged. `npm audit`: 4 high (Prisma's command-line tool) and 18 moderate (jest's tooling, no fixed release) at the root; 2 high in the frontend's test tooling (`parse5` through `jsdom`, published since Phase 2, fix is a breaking jsdom upgrade); none in code that serves a request. Not checked: the new code through the Vite dev proxy and from a phone (the running dev servers are the old code; restart both); installing to a real phone's home screen; a developer's unexplained one-off failure of two `profile.test.js` tests, not seen again in 15 runs. The production build cannot be opened over plain `http://` from another device (the security headers force HTTPS), so phone checks use the dev server until 3.2. For 3.2: confirm `req.ip` is the visitor's address on the real host; the host must set `NODE_ENV=production` or the cookie is not `Secure`; if the app's domain is shared with other people's pages, consider the `__Host-` cookie prefix, and note the HSTS header covers subdomains for a year. Open with Danil: the app's icon (the favicon is the Charlotte mark; a 512 px icon is needed) before 3.2 goes public. Next, 3.1b: the upload budget, logout ending the session on the server, the 10 MB cap.

**Phase 1 is complete.**

Where the app is going, in what order, and why. Read with `FEATURES.md` (what must survive) and `AUDIT.md` (what is wrong today; finding numbers like S1 refer to it).

## Direction

Norm's Bucket List becomes a self-managed bucket list. A student logs a tradition with a photo and it is done. Staff review, staff accounts and notifications leave the running app and stay recoverable from the `before-overhaul` tag. One admin curates the traditions and reads feedback and suggestions.

It is built phone-first as a web app, then wrapped for Google Play. iOS waits for the $99 a year to be worth it.

## Decisions

| Decision | Choice | Why |
|---|---|---|
| Interface | Keep React 19 + Vite | It is already written in it, Capacitor wraps it without changes, and it is the most widely known option for whoever inherits the app. Nothing about this app needs more. |
| Mobile app | Capacitor around the same web app | One codebase for website, Android and later iOS. Gives the native camera and haptics the design direction asks for. |
| Before the stores | Installable web app | Students open the site on their phone and can add it to the home screen. Free, and no store review. |
| Server | Keep Express 5 + Prisma + PostgreSQL | Standard, well documented, and any university IT team can host it. The problems found are in how it was used, not in the tools. |
| Deployment shape | One service: Express serves the API and the built website | Removes cross-site cookies and CORS setup, which removes finding S13 outright. |
| Photos | Stored by the server, private to their owner, re-encoded on upload | Works across devices and makes the collage possible. Re-encoding strips location data and makes it impossible to upload anything that is not an image. |
| Validation | `zod` schemas at the route | One readable place per endpoint for what input is allowed. |

## Rewrite or repair

**Server: repair.** Routing, sessions, Prisma and the role check are sound, and authorization passed every test. The work is deleting parked features, splitting one 1,241-line controller by subject, and adding the validation and limits that are missing. After the parked code goes, roughly a third of the controller remains.

**Database: fresh baseline.** There is no real data, so the ten migrations are replaced by one that describes the new model. `tradition_submissions` (with its `pending / approved / denied` states) becomes `entries`: one row per student per tradition, enforced by the database.

**Interface: rewrite, screen by screen.** Three reasons a repair would cost more than it saves:

1. The design changes completely: sidebar to bottom tab bar, pop-up windows to full screens, approval states gone.
2. Every page carries its own copy of the login check, logout, API address and helpers (Q1, Q2).
3. The 4,552 lines of CSS share no values and collide with each other (Q6).

Each task replaces one old screen with a new one, so the app works after every task. The old page and its CSS are deleted in the same task.

## Real data

None exists. The local database holds seed data and test accounts only, and the app has never been deployed. Schema changes need no migration plan or backup until Phase 3 puts real students on it. From task 3.2 on, a verified backup is required before any task that changes the database structure.

## Phase 1: A sound server

The interface keeps working throughout. Tasks that change the API include the smallest matching edit to the old pages.

| # | Task | Resolves | Done when |
|---|---|---|---|
| 1.1 | **Test harness.** Separate the Express app from starting the server. Tests run against their own database, created and emptied by the test run. Replace the current tests with real ones for sign-up, login, profile and role checks. Apply non-breaking `npm audit` fixes. | R1, T1, T2, S15 | `npm test` passes, exits on its own, and leaves the development database untouched |
| 1.2 | **Park and prune.** Remove staff accounts, the staff role, notifications, feedback responses and the Help page from server and interface. The review queue stays until 1.5 so no submission is left unreviewable; the admin reviews meanwhile. Remove the demo routes and leftover scripts. Write `docs/PARKED.md`: what was removed and how to get it back from the tag. | S7, C2, Q7 | Removed routes return 404; students and the admin can still do everything in `FEATURES.md` not marked Park or Drop |
| 1.3 | **Harden accounts.** Server-side validation for every auth endpoint. Emails stored lower-case. Attempt limits on login, sign-up and uploads. Refuse to start without `JWT_SECRET`. Check the account still exists and read its role from the database on each request. One error handler that returns plain JSON. Standard security headers. | S4, S5, S6, S8, S9, S10, S12, S14, C3 | Each listed finding has a test that fails before and passes after |
| 1.4 | **Split the controller.** One route file and one handler file per subject: auth, traditions, entries, feedback, suggestions. Shared error handling instead of a try/catch in every function. No behaviour change. | Q3, Q4 | Tests pass unchanged; no file over about 250 lines |
| 1.5 | **New data model.** One baseline migration. The review queue and the pending state are removed here. A password change ends that account's other sessions (the rest of S9; it needs a new column). `entries` replaces submissions: logging completes a tradition; a student can edit the note, replace the photo, or remove the entry; one entry per student per tradition. Traditions are retired, never deleted. `category` and `approved` go. Length limits on all text. | C5, C6, Q5, S12 | Tests cover log, edit, remove, duplicate refused, and another student's entry refused |
| 1.6 | **Photo pipeline.** Every upload is decoded and re-encoded on the server to a display size and a thumbnail, with metadata stripped. Files get server-chosen names. Student photos and avatars are served only to their owner through the API, with caching. Tradition banners stay public. Avatars move out of the user record. Student uploads leave git. | S1, S2, S3, S11, S16, C4, R3, R4 | The S1 upload is refused; a photo fetched without its owner's session returns 404; a stored photo has no location data |

**Risk note for 1.3, 1.5 and 1.6:** these touch authentication and other users' data, so each gets a full diff read and a second, independent review.

## Phase 2: The new interface

Built to the design direction: photo-led cards, bottom tab bar, one quiet progress count, flat Charlotte green on a neutral base with gold as accent, short dry copy, no gradients.

| # | Task | Resolves | Done when |
|---|---|---|---|
| 2.1 | **Foundations.** One API client using relative addresses, with a development proxy to the API. One session provider and route guard. The shell owns logout. Old pages lose their private copies. A catch-all route for unknown addresses (old `/staff` and `/help` bookmarks currently show a blank page). | Q1, Q2, C1 | No `localhost` in `frontend/src`; logout works from every page |
| 2.2 | **Design tokens and first screens.** Colours, type scale, spacing and radii as CSS variables. Bottom tab bar on phones. One accessible sheet/dialog. New landing page (with a compressed hero), login, sign-up, and the home screen's photo-led cards with a done / not-done state. **Design checkpoint: Danil reviews this before more screens are built.** | A1, Q6, R2 | Danil approves the look on a phone-sized screen; landing loads under 500 KB |
| 2.3 | **Traditions list.** Search, tag chips, "x of 18" in the header. | A2, R5 | Usable one-handed at 375 px; filter works by touch and keyboard |
| 2.4 | **Tradition detail and logging.** Detail screen; camera-first log flow in as few taps as possible; the completion moment (drawn check mark, count-up, "Tradition 7 of 18."). Edit and remove an entry. | C8 | Log, edit and remove all work on a phone-sized screen |
| 2.5 | **Profile.** Grid of the student's own photos, quiet stats, edit details, avatar, change password. | | Replaces Profile, Completed and Pending pages |
| 2.6 | **Collage.** From the profile: a corkboard, "<first name>'s Collage", with every photo pinned to it; it grows downward as photos are added. Brief: `docs/tasks/2.6-collage.md`. The "wrapped"-style run-through first planned here was dropped by Danil on 2026-12-23. | | A student can open it from the profile on a phone-sized screen, empty or full |
| 2.7 | **Feedback and suggestions.** One short screen for each, reached from the profile. | | Both send and confirm |
| 2.8 | **Admin.** Add, edit and retire traditions, including the seasonal flag. One inbox for feedback and suggestions; "turn into tradition" pre-fills the form. | C7 | Admin can retire and restore a tradition; a student cannot reach any admin screen or endpoint |
| 2.9 | **Clean-up.** Delete remaining old pages, CSS, jQuery and template files. Lint clean. | Q7, Q8 | Lint passes; no unused files |

Changed on 2026-12-22 at Danil's request: the recap (2.6) is new, pulled forward from the Phase 5 collage; the tasks after it moved down one number.

Changed on 2026-12-07 with Danil's agreement: the landing page (from the clean-up task) and the home cards (from 2.3) moved into 2.2, because the things he dislikes about the old interface are there (see `DESIGN.md`) and the checkpoint should show them.

Accessibility findings A3 and A4 are closed screen by screen: each screen task checks headings, labels, announced messages, and status that does not rely on colour alone.

## Phase 3: Put it in front of students

| # | Task | Resolves | Done when |
|---|---|---|---|
| 3.1 | **One deployable service.** Upgrade to Prisma 7 to clear the remaining dependency advisories. Express serves the built website. Cookie set to same-site. Set `trust proxy` so per-IP limits see the real client address. Configuration from environment only. Web app manifest and icons so it installs to a home screen. | S13 | A production build runs locally from one command |
| 3.2 | **Hosting.** Deploy the app, database and photo storage. Daily database backups, with one restore tested. Health check. **Needs Danil: provider choice and accounts.** | R6 | A student can sign up and log a tradition at a public address |
| 3.3 | **Password reset by email.** **Needs Danil: a domain name and an email-service account.** | | Reset link works once and expires |
| 3.4 | **Your data.** Delete my account and everything in it. A short, plain privacy page. Both app stores require account deletion. | | Deleting an account removes its entries and photo files |

Changed on 2026-12-29, decided by the lead at Danil's request ("whatever is better for the app people actually use"): 3.1 does not upgrade Prisma. It stays on 6.19. By now the fix npm names for the 4 high advisories is Prisma 8, which is a different ORM (every query rewritten, the migrations folder replaced, ES modules only); Prisma 7.10.1 would be a real change to the client's set-up and still leave one of the four. All four are in the Prisma command-line tool's reading of its configuration file, which is run by hand for migrations and seeding and is not reachable by a request. A live app is better served by the client its 179 tests were written against. Look again when Prisma 7 carries the last fix, or before any larger backend work.

### Hosting options for 3.2

Danil chose free tiers first (2026-12-04). A free server keeps no files between restarts, so photos must be in separate storage from day one. Prices were checked on 2026-12-04 from secondary sources and must be confirmed on each provider's own page before choosing.

| Part | Likely choice | Expected cost |
|---|---|---|
| App server | Render free web service to start | $0. It sleeps when idle, so the first visit after a quiet spell is slow. Move to an always-on instance (about $5–10 a month) when that starts to hurt; it is a setting, not a code change. |
| Database | Neon free tier (about 0.5 GB) | $0 at this scale |
| Photos | Cloudflare R2 (10 GB free, no download fees) | $0 for the first several thousand photos |
| Email | Resend free tier (100 a day) | $0 |
| Domain | Any registrar | About $12 a year |

The university could host the same single service on its own infrastructure later; nothing above is provider-specific.

## Phase 4: Android app

| # | Task | Done when |
|---|---|---|
| 4.1 | **Capacitor wrap.** Android project, native camera for the log flow, light haptics on completion, app icon and splash. | The app installs on an Android phone and logs a tradition with the camera |
| 4.2 | **Play Store release.** Listing, screenshots, privacy details, closed test. **Needs Danil: a Google Play developer account ($25 once).** | Available on Google Play |

Two things to know before 4.2:

- Google requires new personal developer accounts to run a closed test with at least 12 testers for 14 days before public release. Confirm this in Play Console; it sets the earliest launch date.
- Both stores review trademark use. An app carrying UNC Charlotte's name and logo without permission can be refused or removed. The website has no such gate.

iOS is the same Capacitor project plus an Apple developer account ($99 a year) and a Mac to build on.

## Phase 5: New features

Only after Phases 1 to 3. Sizes: S is one task, M is two or three, L is a phase of its own.

| Feature | Student problem it solves | Size |
|---|---|---|
| Milestone moments at the first tradition, 25 / 50 / 75 % and the finish | Four years is a long time to stay interested in a checklist | S |
| "1,204 Niners have done this" on each tradition | No sense that anyone else is taking part | S |
| Seasonal traditions surfaced when they are on | Missing the once-a-year ones, like the polar plunge | S |
| Share a completion as an image | Nothing to show friends, and no way for the app to spread | M |
| Save or share the collage as an image; the on-screen collage is task 2.6 | The photos are the keepsake, and a keepsake is something you can keep and send | M |
| Several photos per tradition | Some traditions happen more than once | M |
| Reminders for seasonal traditions (needs push notifications) | Forgetting the app exists between traditions | M |
| University edition: verified email, staff review, rewards, leaderboards | The university wants proof before giving rewards | L |

## What is confusing or unfinished today

The product review behind the plan. Each item is resolved by the task named.

- **The app promises progress tracking and shows none.** There is no count anywhere. (2.3)
- **Submitting takes a pop-up inside a pop-up**, and the note is mandatory. (2.4)
- **"Pending" means two different things** depending on who is logged in, on one page. (1.2, 2.5)
- **"Completed" shows the tradition's stock photo**, not the student's own. (2.5)
- **"Weekly Featured" reshuffles on every visit**, so it is neither weekly nor featured. (dropped; returns as seasonal traditions)
- **Tag filtering needs a keyboard.** (2.3)
- **Feedback goes into a void.** Students never see a reply, and the Help page's report form sends nothing. (1.2, 2.7)
- **Suggestions are a dead end for the admin**, who must retype an approved one as a tradition. (2.8)
- **Nothing can be undone.** A student cannot fix a wrong photo. (1.5, 2.4)
- **On a phone the menu hides behind a button** and each destination is two taps away. (2.2)

## How the work runs

One task at a time, each with a brief in `docs/tasks/`, done by the developer agent, reviewed by the lead, and committed on `overhaul`. The rules are in `docs/LEAD.md` (written when this plan is approved). The end of each phase is a check-in with Danil and a good point to start a fresh chat.
