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

export const STATUS_META: Record<
  ProposalStatus,
  { label: string; badge: string; description: string }
> = {
  SENT: {
    label: "Sent",
    badge: "bg-gray-100 text-gray-800 border-gray-300",
    description: "Proposal submitted to the client.",
  },
  VIEWED: {
    label: "Viewed",
    badge: "bg-sky-50 text-sky-800 border-sky-200",
    description: "Client opened the proposal.",
  },
  REPLIED: {
    label: "Replied",
    badge: "bg-indigo-50 text-indigo-800 border-indigo-200",
    description: "Client sent a message.",
  },
  INTERVIEW: {
    label: "Interview",
    badge: "bg-amber-50 text-amber-800 border-amber-200",
    description: "Call or interview scheduled or done.",
  },
  HIRED: {
    label: "Hired",
    badge: "bg-emerald-50 text-emerald-800 border-emerald-200",
    description: "Contract started.",
  },
  NOT_HIRED: {
    label: "Not hired",
    badge: "bg-red-50 text-red-800 border-red-200",
    description: "Client hired someone else or declined.",
  },
  CLOSED: {
    label: "Closed",
    badge: "bg-zinc-100 text-zinc-600 border-zinc-300",
    description: "Job closed or withdrawn with no outcome.",
  },
};

export function isProposalStatus(value: unknown): value is ProposalStatus {
  return typeof value === "string" && (PROPOSAL_STATUSES as readonly string[]).includes(value);
}

export const MAX_NAME_LENGTH = 80;
