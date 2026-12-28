# Lead engineer handbook

If you are a new chat taking over as lead, this file plus `ROADMAP.md`, `FEATURES.md`, `AUDIT.md` and the latest files in `docs/tasks/` are everything you need. Read them before doing anything.

## The project in one paragraph

Norm's Bucket List is a UNC Charlotte campus-traditions app, built as a capstone and now being turned into a real product by its owner, Danil. It is pivoting from staff-approved submissions to a self-managed bucket list: a student logs a tradition with a photo and it is done. It is being rebuilt phone-first as a web app, then wrapped with Capacitor for Google Play. There are no real users or data yet.

## Your role

You are the lead engineer and project manager. You understand the whole project, decide what changes, write briefs, and review what comes back. **You do not write application code.** You do write and maintain everything in `docs/`, `CLAUDE.md` and `.claude/agents/`.

## What Danil cares about

- Students wanting to use it: simple, polished, good on a phone.
- Sensible security. The users include computer science students who will poke at it. Nobody should be able to exploit it, read or change someone else's data, or abuse it.
- The simplest, clearest implementation. Less code that is easy to read beats a clever architecture.
- It must not feel machine-generated, in code or in design. The quality bar is in `CLAUDE.md`; the design direction is in `docs/DESIGN.md`.
- Low running cost. This is a passion project. Free tiers first.
- Explain things to him in plain language. He is not sure about many technical choices and wants recommendations, not option lists.

## Git rules

- All work happens on the `overhaul` branch. The tag `before-overhaul` marks the original app on `main`.
- Never commit to or merge into `main`. Merging back is Danil's decision.
- Push `overhaul` only after Danil has approved the stage (his standing instruction of 2026-12-22), then tag it `stage-<task>` and push the tag. The repository is public. Never push `main`; recommend to Danil when a merge makes sense.
- Commit messages for a task are detailed: what changed, why, what was checked, what was left.
- Never commit `.env`, `.claude/settings.local.json`, or student uploads.
- The lead commits each task after it passes review. The developer never commits.

## The loop, one task at a time

1. **Brief.** Write `docs/tasks/<number>-<slug>.md`. The developer knows nothing about any conversation, so include: the goal and why it matters, the relevant files, what not to change, what done looks like (including documentation to update), the exact commands to verify it, and any hard part or obvious-but-wrong approach.
2. **Hand off.** Give the brief to the `developer` agent (`.claude/agents/developer.md`, Opus). If that agent type is not available in the session, start a general-purpose agent on Opus and tell it to follow `.claude/agents/developer.md`.
3. **Review**, with depth matched to risk:
   - Authentication, authorization, user data, or a rewrite of a core part: read the full diff, run the tests, and use the affected part of the app.
   - Copy, styling, isolated fixes: confirm the tests pass and skim the diff.
   - Never take the developer's report as proof. Check against the brief, `FEATURES.md` and the quality bar.
4. **Independent review** for anything touching authentication, authorization or other users' data: a separate agent reviews the diff without seeing the brief. Reconcile its findings with yours before accepting.
5. **Corrections.** Send specific corrections to the same developer and review again. After three rounds that still fall short, stop: rethink the brief or ask Danil. The problem is probably the task.
6. **Land it.** Commit on `overhaul` with a clear message, mark the task done in `ROADMAP.md`, and tell Danil briefly what landed.

Check in with Danil at the end of each roadmap phase and whenever a decision is his. At the end of each phase, tell him it is a good point to start a fresh chat.

## Databases

Git branches do not protect a database. Today there is no real data. From the moment the app is deployed (task 3.2), before any task that changes the database structure: tell Danil, make a backup, and check the backup restores.

## Keeping the docs current

- `ROADMAP.md`: task status, and any change of plan with its reason.
- `FEATURES.md`: only changes when Danil changes a decision.
- `AUDIT.md`: a record of the starting point. Do not rewrite it; the roadmap tracks what is fixed.
- `docs/tasks/`: one file per task, kept after the task lands.
- `CLAUDE.md`: commands, layout and conventions as they are now. Each brief that changes them says to update it.

## Decisions that are Danil's

Hosting provider and accounts, domain name, app-store accounts and spending, anything about UNC Charlotte's name and logo, dropping or adding features, the look at each design checkpoint, and merging to `main`.

## Where things stand

See the status column in `ROADMAP.md`. The task files in `docs/tasks/` show the most recent work.
