// CRM status pipeline. Client-safe (no Prisma import); values match the
// ProposalStatus enum in schema.prisma.
//
//   SENT -> VIEWED -> REPLIED -> INTERVIEW -> HIRED | NOT_HIRED | CLOSED
//
// Any status can be set from any other (the team needs to fix mistakes and
// reopen closed deals); every change is recorded in the status history.

export const PIPELINE_STEPS = ["SENT", "VIEWED", "REPLIED", "INTERVIEW"] as const;
export const OUTCOMES = ["HIRED", "NOT_HIRED", "CLOSED"] as const;
export const PROPOSAL_STATUSES = [...PIPELINE_STEPS, ...OUTCOMES] as const;

export type ProposalStatus = (typeof PROPOSAL_STATUSES)[number];
export type ProposalType = "PROJECT" | "MILESTONE";

// Tailwind classes use the Tender Register tokens (tailwind.config.ts).
export const STATUS_META: Record<
  ProposalStatus,
  { label: string; badge: string; dot: string; description: string }
> = {
  SENT: {
    label: "Sent",
    badge: "bg-rule-soft text-ink",
    dot: "bg-ink-3",
    description: "Proposal submitted to the client.",
  },
  VIEWED: {
    label: "Viewed",
    badge: "bg-viewed-tint text-viewed",
    dot: "bg-viewed",
    description: "Client opened the proposal.",
  },
  REPLIED: {
    label: "Replied",
    badge: "bg-stamp-tint text-stamp",
    dot: "bg-stamp",
    description: "Client sent a message.",
  },
  INTERVIEW: {
    label: "Interview",
    badge: "bg-interview-tint text-interview",
    dot: "bg-interview",
    description: "Call or interview scheduled or done.",
  },
  HIRED: {
    label: "Hired",
    badge: "bg-form-tint text-form",
    dot: "bg-form",
    description: "Contract started.",
  },
  NOT_HIRED: {
    label: "Not hired",
    badge: "bg-oxide-tint text-oxide",
    dot: "bg-oxide",
    description: "Client hired someone else or declined.",
  },
  CLOSED: {
    label: "Closed",
    badge: "bg-paper text-ink-3 ring-1 ring-inset ring-rule",
    dot: "bg-rule-strong",
    description: "Job closed or withdrawn with no outcome.",
  },
};

export function isProposalStatus(value: unknown): value is ProposalStatus {
  return typeof value === "string" && (PROPOSAL_STATUSES as readonly string[]).includes(value);
}

export const MAX_NAME_LENGTH = 80;
