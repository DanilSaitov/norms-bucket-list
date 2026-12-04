# Parked features

Features removed from the running app when it became a self-managed bucket list. They are not lost: the complete original app is at the git tag `before-overhaul` (commit `c982581`).

They are parked, not dropped, because they are what the app needs if UNC Charlotte adopts it: staff who verify submissions, and the messaging around that.

## What is parked

| Feature | What it did | Where it lived at `before-overhaul` |
|---|---|---|
| Review queue | Staff saw traditions with pending submissions, opened each one, and approved or denied it with a comment | `frontend/src/pages/PendingTraditions.jsx` (staff view); `getTraditionsAwaitingReview`, `getTraditionPendingSubmissions`, `reviewTraditionSubmission` in `src/controllers/traditionsDbController.js` |
| Submission states | A submission was `pending`, `approved` or `denied`; a student could resubmit only after a denial | `Tradition_Submissions` in `prisma/schema.prisma`; `createTraditionSubmission` in the same controller |
| Staff accounts | The admin created, listed and deleted staff users | `frontend/src/pages/AdminStaff.jsx`; `createStaffUser`, `getStaffUsers`, `deleteStaffUser` in `src/controllers/authController.js` |
| Staff role | A third role between student and admin | `Role` enum in `prisma/schema.prisma`; `requireRole` in `src/middleware/auth.js` |
| Notifications | In-app messages when a submission or suggestion was reviewed or feedback answered, with an unread badge | `frontend/src/pages/Notifications.jsx`; `src/routes/notificationRoutes.js`; `Notification` model |
| Feedback responses | Staff wrote one reply to a feedback message | `frontend/src/pages/AdminFeedback.jsx`; `respondToFeedback` in `src/controllers/traditionsDbController.js` |
| Staff dashboard | A page of links to the staff tools | `frontend/src/pages/StaffDashboard.jsx` |

## Looking at the old code

Read one file as it was:

```bash
git show before-overhaul:frontend/src/pages/PendingTraditions.jsx
```

Run the whole original app in a separate folder, without disturbing current work:

```bash
git worktree add ../norms-original before-overhaul
```

## Bringing a feature back

Do not copy the old files in as they are. Use them as a reference for behaviour and rebuild on the current structure, for three reasons:

1. The data model changed. Submissions with three states became entries that are complete when logged.
2. The old code has known defects. They are listed in `AUDIT.md` under "Findings in code that is being parked".
3. The interface was rewritten with shared pieces the old pages do not use.

A university edition is on the roadmap as a Phase 5 item: verified email, staff review, rewards and leaderboards.
