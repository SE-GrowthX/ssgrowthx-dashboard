// Shared milestone types + validation, used by the API route and the UI.
import { OutputValidationError } from "./proposalOutput";

export const MIN_MILESTONES = 1;
export const MAX_MILESTONES = 10;
export const MAX_MILESTONE_DAYS = 120;

export type Milestone = {
  name: string;
  title: string;
  shortTitle: string;
  timelineDays: number;
  amount: number;
};

export type MilestonePlan = {
  totalPrice: number;
  currency: string;
  totalDays: number;
  pricingNote: string;
  milestones: Milestone[];
};

export class PlanValidationError extends OutputValidationError {}

function cleanText(value: unknown, field: string, index: number): string {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text) throw new PlanValidationError(`Milestone ${index + 1} is missing "${field}"`);
  return text;
}

/**
 * Validates the model's milestone JSON and enforces the money/time invariants:
 * exactly `count` milestones, whole-dollar amounts > 0 that sum exactly to the
 * total, and integer timelines within 1..MAX_MILESTONE_DAYS.
 */
export function normalizeMilestonePlan(
  raw: unknown,
  count: number,
): { plan: MilestonePlan; proposal: string } {
  const data = raw as Record<string, unknown> | null;
  if (!data || typeof data !== "object") throw new PlanValidationError("Plan is not an object");

  const proposal = typeof data.proposal === "string" ? data.proposal.trim() : "";
  if (!proposal) throw new PlanValidationError("Cover letter is missing");

  const list = Array.isArray(data.milestones) ? data.milestones : [];
  if (list.length !== count) {
    throw new PlanValidationError(`Expected ${count} milestones, got ${list.length}`);
  }

  const milestones: Milestone[] = list.map((m: Record<string, unknown>, i: number) => {
    const days = Math.round(Number(m?.timelineDays));
    if (!Number.isFinite(days) || days < 1 || days > MAX_MILESTONE_DAYS) {
      throw new PlanValidationError(
        `Milestone ${i + 1} timeline must be 1–${MAX_MILESTONE_DAYS} days`,
      );
    }
    const amount = Number(m?.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new PlanValidationError(`Milestone ${i + 1} amount must be greater than 0`);
    }
    return {
      name: cleanText(m?.name, "name", i),
      title: cleanText(m?.title, "title", i),
      shortTitle: cleanText(m?.shortTitle, "shortTitle", i),
      timelineDays: days,
      amount,
    };
  });

  const sum = milestones.reduce((acc, m) => acc + m.amount, 0);
  const statedTotal = Number(data.totalPrice);
  // The stated total is what the cover letter quotes, so it wins; fall back to
  // the sum only if the model gave no usable total.
  const total = Math.round(Number.isFinite(statedTotal) && statedTotal > 0 ? statedTotal : sum);
  if (total < count) {
    throw new PlanValidationError("Total price is too small to split across milestones");
  }

  // Rescale to the total in whole dollars (largest-remainder method) so the
  // amounts always sum exactly and no milestone ends up at $0.
  const shares = milestones.map((m) => (m.amount / sum) * total);
  const amounts = shares.map((s) => Math.max(1, Math.floor(s)));
  let diff = total - amounts.reduce((a, b) => a + b, 0);
  const order = shares
    .map((s, i) => ({ i, frac: s - Math.floor(s) }))
    .sort((a, b) => b.frac - a.frac);
  for (let k = 0; diff > 0; k = (k + 1) % order.length, diff--) amounts[order[k].i]++;
  // Only reachable when the max(1, …) floor pushed the sum over the total.
  for (let k = order.length - 1; diff < 0; k = (k - 1 + order.length) % order.length) {
    if (amounts[order[k].i] > 1) {
      amounts[order[k].i]--;
      diff++;
    }
  }
  milestones.forEach((m, i) => (m.amount = amounts[i]));

  return {
    proposal,
    plan: {
      totalPrice: total,
      currency: "USD",
      totalDays: milestones.reduce((acc, m) => acc + m.timelineDays, 0),
      pricingNote: typeof data.pricingNote === "string" ? data.pricingNote.trim() : "",
      milestones,
    },
  };
}

/** Plain-text block for pasting a milestone into Upwork or a message. */
export function formatMilestone(m: Milestone, index: number): string {
  return [
    `Milestone ${index + 1}: ${m.name}`,
    `Title: ${m.title}`,
    `Short title: ${m.shortTitle}`,
    `Timeline: ${m.timelineDays} day${m.timelineDays === 1 ? "" : "s"}`,
    `Amount: $${m.amount.toLocaleString("en-US")}`,
  ].join("\n");
}
