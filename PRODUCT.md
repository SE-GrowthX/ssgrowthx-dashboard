# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Freelancers bidding on Upwork for their own profile. They work on a desktop or laptop with Upwork open in another tab: they find a job, paste the full post into the bot, read whether it is worth applying to, and copy the cover letter, milestones and screening answers into Upwork's proposal form. They do this many times a day, so speed, scanability and reliable copying matter more than anything else. Phone use is rare.

## Product Purpose

Proposal Analysis & Writing Agent decides whether an Upwork job is worth the connects and, if it is, writes the proposal. It scores the job against the chosen freelancer profile (skills, relevant projects, budget fit, client quality), flags red flags, and only writes a proposal for jobs that score 70 or higher. Success means the freelancer spends fewer connects on poor jobs, sends better proposals faster, and can see which sent proposals turned into replies, interviews and hires.

## Positioning

It works from the freelancer's own stored profile and real portfolio items, not generic copy: every proposal is grounded in that profile, answers the client's own questions, and is only written after a fit check that can say "don't apply".

## Operating Context

- Main loop: select profile → paste job post → read analysis and Recommended / Not recommended verdict → choose By Project or By Milestone → copy cover letter, milestone blocks and screening answers into Upwork → mark "Proposal Sent".
- Milestone mode: the user picks a milestone count; each milestone (name, title, short title, timeline in days, amount) is copied separately. Amounts always sum to the total price.
- Screening questions on the Upwork form get one answer each, copied into separate fields. Questions inside the job description are answered inside the cover letter.
- CRM: every sent proposal has its own page with a status pipeline (Sent → Viewed → Replied → Interview → Hired / Not hired / Closed), status history with who and when, and a list view filtered by status, profile, date and title.
- Profiles: name, professional title, hourly rate, bio, GitHub URL, portfolio URL, and portfolio projects (title, description, link).
- Generation uses Google Gemini and can take several seconds, and the model is sometimes temporarily busy.

## Capabilities and Constraints

- Next.js 16 (App Router, Cache Components), React 19, Tailwind CSS 3, Prisma with PostgreSQL (Neon).
- No login yet: "sent by" / "changed by" is a name remembered in the browser.
- Output language follows the job post's language.
- Text the user copies must be shown exactly as it will be pasted (no hidden formatting).

## Brand Commitments

- Keep the SEGX logo (`public/SEGX-logo.png`) and the product name "Proposal Analysis & Writing Agent" exactly as they are.

## Evidence on Hand

- Real freelancer profiles and portfolio items live in the database (seed data in `app/prisma/seed.ts`).
- No testimonials, usage metrics or win-rate figures exist; do not invent them.

## Product Principles

1. The verdict comes first: make "apply or not" obvious before any writing appears.
2. Copying is the core action: every piece the user pastes into Upwork gets its own clear copy control and exact text.
3. Honest over flattering: show red flags and "not recommended" as plainly as a good score.
4. Never lose work: generated text, saved proposals and status history stay reachable.
5. Fast and repeatable: the tool is used many times a day, so the common path needs the fewest clicks and no surprises.

## Accessibility & Inclusion

No product-specific requirement established; target WCAG 2.2 AA as the baseline.
