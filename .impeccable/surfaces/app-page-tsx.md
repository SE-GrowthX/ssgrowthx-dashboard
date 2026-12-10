---
version: 1
slug: "app-page-tsx"
primary_target: "app/page.tsx"
related_targets: ["app/crm/page.tsx","app/crm/[id]/ProposalDetailClient.tsx","app/profiles/page.tsx","app/profiles/[id]/ProfileDetailClient.tsx"]
---

# App shell: Analyze, Sent bids (CRM), Profiles

Scope: the whole web app (Operate mode). Routes: `/` analyze → results, `/crm`, `/crm/[id]`, `/profiles`, `/profiles/[id]`.

Audience and job: freelancers bidding on Upwork from a laptop, many times a day. Paste a job, read the verdict, copy cover letter / milestones / screening answers into Upwork, then track the sent bid.

Constraints: keep SEGX logo and the name "Proposal Analysis & Writing Agent"; Tailwind 3; all existing behaviour (apply-mode popup, milestone count, copy controls, duplicate warning, status pipeline + history) stays. User pain: results hard to scan, plain/dated look, disjointed navigation, clunky forms. Must not feel generic.

## Direction contract

THESIS: Every job is a tender notice. The tool reads it, stamps a verdict, and files the bid as lettered schedules. Refuses the stock SaaS layout of white cards stacked down one column under an indigo accent.

OWN-WORLD: Green form-ink shell (#1F5C4A rail and primary actions) on a cool off-white paper ground, blue-black ink text, manila (#D9C38F) only for the active schedule tab, violet stamp-pad ink (#5B3FA8) only for the Recommended stamp; red-oxide for "not recommended" and red flags. Public Sans for UI, JetBrains Mono for scores, amounts, days and BID reference numbers. Hairline form rules, 6–8px radii, no gradients, no glow. Colour only does jobs (raise from Ikeda).

STORY: The freelancer sees in one glance whether to spend connects, then works through Schedule A (letter), B (milestones), C (screening) copying each piece, marks it sent, and later finds it in the register by BID number and status.

FIRST VIEWPORT: Persistent green left rail (logo, product name, Analyze, Sent bids with count, Profiles). Analyze results: top bar with job title, profile chip and the primary "Proposal sent" action; left column verdict panel (score at 76px mono, rotated violet RECOMMENDED stamp, four criterion bars, red flags, client facts); right column schedule tabs A/B/C on manila, active sheet with copy controls on every piece. Before analysis the same frame holds the paste form.

FORM: Tender Register, candidate 5 of 7 on my ordered list (registered post, transit signage, counterfoil books, departure boards, tender forms, case dockets, cricket scoreboards). seed:faf078b05ad14e1c. Signature move: the verdict lands as a violet rubber-stamp impression (short press-in motion, reduced-motion = static). Raises: milestone bars whose length is their days (Labanotation); every sent bid named by a reference number BID-xxxx (Saville).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
