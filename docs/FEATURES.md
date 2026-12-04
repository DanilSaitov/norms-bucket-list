# Feature inventory

What the app does at tag `before-overhaul` (commit `c982581`), feature by feature. This is the checklist for the overhaul: every line is either carried over, parked, or dropped on purpose.

**Status: confirmed by Danil on 2026-12-04.** Update the Proposal column only when he changes a decision.

Proposal values:

- **Keep**: carried into the new app, possibly redesigned.
- **Change**: the need stays, the behaviour changes with the pivot to a self-managed bucket list.
- **Park**: removed from the running app. The code stays recoverable from the `before-overhaul` tag and returns if the university adopts the app.
- **Drop**: not carried over.

Behaviours marked † were read from code by a helper agent and not yet run by the lead.

## The pivot this inventory assumes

Students log traditions for themselves. Logging a tradition with a photo completes it immediately; nobody approves or denies. Staff review, staff accounts and approval notifications are parked. One admin (the owner) still curates the traditions list and reads feedback and suggestions.

Decisions confirmed with the pivot:

- Two roles only: student and admin.
- A log entry needs a photo; the note is optional.
- One photo per tradition for now. Several photos per tradition is on the roadmap as a later feature.
- Tags stay (social, club, landmark and so on). Only the separate `category` field goes, because the tags already say the same thing.
- The web app comes first and must work well in a phone browser. The Android app follows; iOS waits.

## 1. Accounts and sessions

| # | Behaviour today | Proposal |
|---|---|---|
| 1.1 | Sign up with first name, last name, username (max 15), `@charlotte.edu` email (suffix check only, not verified), password (min 6, client-side only), graduation year (current year to +10, client-side only). Signs the user in and goes to Home. | Keep, with the validation moved to the server |
| 1.2 | Duplicate username or email is rejected with "Username or email already exists". | Keep |
| 1.3 | Log in with email and password. Redirects by role: student to `/home`, staff to `/staff`, admin to `/admin`. | Keep (two roles: student, admin) |
| 1.4 | Session is a 7-day JWT in an httpOnly cookie. | Keep |
| 1.5 | Log out clears the cookie and returns to login. Broken on Feedback, Feedback Inbox and Notifications pages, where it only navigates. † | Keep, fixed |
| 1.6 | Every page checks the session itself and sends logged-out users to `/login`. Wrong-role users are redirected to their own dashboard. | Keep, done once in a shared place |
| 1.7 | No password reset, no email verification. | Add password reset (roadmap). Verification waits for university adoption. |

## 2. Landing page

| # | Behaviour today | Proposal |
|---|---|---|
| 2.1 | Full-screen hero photo, title, tagline "The official UNC Charlotte traditions checklist", Log In and Sign Up buttons. | Keep. "Official" comes out until the university agrees. |
| 2.2 | "Explore" scrolls to six feature blurbs that fade in as they enter view. | Change: rewrite for the self-managed app; approval-status blurb goes |

## 3. Browsing traditions (student Home)

| # | Behaviour today | Proposal |
|---|---|---|
| 3.1 | Grid of all active traditions: photo, title, description, coloured tag badges, "View Details". Category is shown when a tradition has no tags. | Keep, redesigned as photo-led cards with a done / not-done state |
| 3.2 | Search by text in title or description; a search term that equals a tag name also matches that tag. Refetches on each keystroke. | Keep |
| 3.3 | Filter by one or more of 12 tags (ctrl-click multi-select inside a collapsed section). | Keep the filter, replace the control with tappable chips |
| 3.4 | Sort: A-Z, Z-A, oldest, newest. Default newest first. | Drop for 18 items; revisit if the list grows |
| 3.5 | "Weekly Featured Traditions": three random traditions, reshuffled on every load, hidden while searching. | Drop for now. A real "this week" pick can return with seasonal traditions. |
| 3.6 | Empty states: `"<term>" not found.` and "No traditions available yet." | Keep |
| 3.7 | Detail modal: banner photo, title, tags, description, the student's submission status, date and staff comment, and their submitted photo and text. | Change: a detail screen showing the tradition and, if logged, your photo, note and date |

## 4. Completing a tradition

| # | Behaviour today | Proposal |
|---|---|---|
| 4.1 | "Make Submission" opens a form: one image (JPG, PNG, WEBP, GIF, HEIC, max 10 MB) and a required text note. | Change: camera-first logging. One photo, required. Note optional. |
| 4.2 | A submission starts as `pending`. The student cannot submit again for that tradition unless the last one was denied. | Change: logging completes the tradition at once |
| 4.3 | Students cannot edit, replace or withdraw a submission. | Change: students can replace the photo, edit the note, or remove the entry |
| 4.4 | Pending page (student view): cards of submissions awaiting approval; click for a read-only modal with text and photo. | Drop (no pending state) |
| 4.5 | Completed page: approved submissions with tradition photo, title, description, date, status and staff comment. The student's own photo is not shown. † | Change: merged into the profile collection, showing the student's own photos |
| 4.6 | Profile "Submitted images" gallery: every submission of any status, with a lightbox. † | Keep, as the profile grid |
| 4.7 | No progress count anywhere. | Add "x of 18" in one place (roadmap) |

## 5. Profile

| # | Behaviour today | Proposal |
|---|---|---|
| 5.1 | Edit first name, last name, username, graduation year. Email and role are read-only. | Keep |
| 5.2 | Profile photo: choose an image up to 800 KB, preview, remove, undo remove. Stored as a base64 string in the users table. | Keep the feature; store it as a file like other photos |
| 5.3 | Change password: current, new (min 6), confirm. | Keep |
| 5.4 | Sidebar shows avatar or initial, name, and "Class of YYYY" (or "Staff account"). | Keep in the new navigation |

## 6. Suggestions and feedback (student side)

| # | Behaviour today | Proposal |
|---|---|---|
| 6.1 | Suggest a tradition: title (max 255) and description (max 1000), success message. No list of past suggestions. † | Keep |
| 6.2 | Send feedback: subject (max 100) and message (max 1000) with character counters. Students only. No history, and staff responses are never shown to the student. † | Keep, simplified to one message box |
| 6.3 | Help page: seven FAQ entries (several inaccurate) and a "Report an Issue" form that sends nothing. † | Drop the page. The issue form becomes the feedback form; a redesigned app should not need a FAQ. |

## 7. Notifications

| # | Behaviour today | Proposal |
|---|---|---|
| 7.1 | A notification is created when a submission or suggestion is approved or denied, or feedback is answered. | Park with staff review |
| 7.2 | Notifications page: list of the latest 50, mark one read, clear one, clear all (with confirm). Unread count badge in the sidebar. † | Park. Nothing in the self-managed app generates notifications. |
| 7.3 | Admin-only API to create a notification for one user; no UI. | Drop |

## 8. Staff review (staff and admin)

| # | Behaviour today | Proposal |
|---|---|---|
| 8.1 | Dashboard of link cards to the staff tools. | Park |
| 8.2 | Review queue: traditions with pending submissions and a count; per tradition, submissions oldest first with student name, username and class year. † | Park |
| 8.3 | Review modal: student, text, photo, comment box, Approve / Deny. Deny requires a comment (client-side only). † | Park |
| 8.4 | Suggestions: filter by pending / approved / denied, approve or deny in one click, details modal. Approving does not create a tradition. † | Change: a plain admin inbox; "turn into tradition" pre-fills the tradition form |
| 8.5 | Feedback inbox: list, set status (unread / read / responded), write one response (max 1000). A second, weaker copy lives as a tab on the suggestions page. † | Change: one admin inbox with read / unread. Responses are parked. |

## 9. Managing traditions (staff and admin)

| # | Behaviour today | Proposal |
|---|---|---|
| 9.1 | List with search, cards truncated to 150 characters. † | Keep (admin only) |
| 9.2 | Add: name, description, at least one tag (checkboxes), banner image (max 5 MB). † | Keep |
| 9.3 | Edit: name, description, tags as free text, banner image. † | Keep, with the same tag picker as Add |
| 9.4 | Delete with a confirm dialog. Also deletes every student's submissions for that tradition without saying so. † | Change: retire a tradition (hide it) instead of deleting students' entries |
| 9.5 | `is_active`, `intermittent` and `category` exist in the database but have no controls. Inactive traditions cannot be seen or re-enabled from the UI. | `is_active` becomes the retire switch. `intermittent` stays as a "seasonal" flag. `category` is dropped; tags cover it. |

## 10. Staff accounts (admin only)

| # | Behaviour today | Proposal |
|---|---|---|
| 10.1 | Create a staff account (username, name, `@charlotte.edu` email, password, graduation year). † | Park |
| 10.2 | List and delete staff accounts with a confirm dialog. † | Park |

## 11. Seed data and developer leftovers

| # | Behaviour today | Proposal |
|---|---|---|
| 11.1 | Seed creates a staff user, an admin user and 18 traditions with tags and photos. | Keep, minus the staff user |
| 11.2 | Demo routes `/`, `/hello` and `/db` on the API. `/db` creates a table. | Drop |
| 11.3 | `scripts/resetTraditions.js`, `src/hello.js`, `src/sum.js` and their tests. | Drop |
| 11.4 | Uploaded photos are committed to git under `uploads/`. | Change: tradition photos become seed assets; student photos never enter git |
