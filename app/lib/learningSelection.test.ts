import { test } from "node:test";
import assert from "node:assert/strict";
import {
  type CurrentJob,
  formatLearningContext,
  type LearningCandidate,
  MAX_EXAMPLES,
  profileLearningText,
  rankLearningExamples,
  selectLearningExamples,
} from "@/app/lib/learningSelection";
import { jobCategoryOf, LEARNING_PROMPTS, learningWeight, technologiesOf } from "@/app/lib/learning";

const PROFILE_A = "profile-a";
const PROFILE_B = "profile-b";

const profileA = profileLearningText({
  title: "Full Stack Developer",
  description: "Next.js, Node.js and PostgreSQL web applications, dashboards and SaaS products.",
  portfolios: [{ title: "Booking SaaS", description: "Next.js app with Node.js API and PostgreSQL." }],
});

const job: CurrentJob = {
  text: "Build a SaaS admin dashboard with Next.js, Node.js API and PostgreSQL database. Need auth and reporting.",
  jobTextHash: "hash-current",
  jobUrlKey: "upwork-current",
  category: jobCategoryOf("", "Build a SaaS admin dashboard with Next.js, Node.js API and PostgreSQL"),
};

let seq = 0;
function example(overrides: Partial<LearningCandidate>): LearningCandidate {
  seq++;
  return {
    profileId: PROFILE_A,
    jobTitle: "Untitled",
    jobText: "",
    jobTextHash: `hash-${seq}`,
    jobUrlKey: null,
    jobCategory: null,
    coverLetter: `Cover letter ${seq}`,
    status: "VIEWED",
    weight: 1,
    learnedAt: new Date(2026, 0, seq),
    ...overrides,
  };
}

const relevantViewed = example({
  jobTitle: "Next.js e-commerce admin panel",
  jobText: "Next.js storefront admin with Node.js backend, PostgreSQL orders and reporting dashboard.",
  jobCategory: "Web development",
  status: "VIEWED",
  weight: 1,
});
const relevantReplied = example({
  jobTitle: "SaaS analytics dashboard",
  jobText: "Dashboard for a SaaS product built with Next.js and Node.js using PostgreSQL for reporting.",
  jobCategory: "Web development",
  status: "REPLIED",
  weight: 2,
});
const unrelatedHired = example({
  jobTitle: "AI customer support chatbot",
  jobText: "Build an OpenAI powered chatbot with RAG over our help center documents, LLM agents and vector search.",
  jobCategory: "AI & machine learning",
  status: "HIRED",
  weight: 4,
});
const unrelatedInterview = example({
  jobTitle: "Flutter fitness mobile app",
  jobText: "Cross platform fitness tracking app for iOS and Android built with Flutter and Firebase.",
  jobCategory: "Mobile apps",
  status: "INTERVIEW",
  weight: 3,
});
const otherProfileHired = example({
  profileId: PROFILE_B,
  jobTitle: "Next.js SaaS dashboard",
  jobText: "Next.js SaaS dashboard with Node.js and PostgreSQL.",
  jobCategory: "Web development",
  status: "HIRED",
  weight: 4,
});

test("learning weights follow the spec and only positive statuses count", () => {
  assert.equal(learningWeight("VIEWED"), 1);
  assert.equal(learningWeight("REPLIED"), 2);
  assert.equal(learningWeight("INTERVIEW"), 3);
  assert.equal(learningWeight("HIRED"), 4);
  for (const s of ["SENT", "NOT_HIRED", "CLOSED"] as const) assert.equal(learningWeight(s), 0);
});

test("relevant examples rank above an unrelated HIRED example", () => {
  const ranked = rankLearningExamples({
    profileId: PROFILE_A,
    profileText: profileA,
    job,
    candidates: [unrelatedHired, relevantViewed, relevantReplied],
  });
  const order = ranked.map((r) => r.example.jobTitle);
  assert.deepEqual(order.slice(0, 2), ["SaaS analytics dashboard", "Next.js e-commerce admin panel"]);
  assert.ok(!order.includes("AI customer support chatbot"), "unrelated HIRED example must be excluded");
});

test("an unrelated HIRED example is never selected just for its outcome", () => {
  const selected = selectLearningExamples({
    profileId: PROFILE_A,
    profileText: profileA,
    job,
    candidates: [unrelatedHired, unrelatedInterview],
  });
  assert.deepEqual(selected, []);
});

test("a relevant VIEWED example beats a HIRED example that is only loosely related", () => {
  const looselyRelated = example({
    jobTitle: "Build a company website",
    jobText: "Looking for a developer to build a corporate website and landing page with a contact form.",
    jobCategory: "Web development",
    status: "HIRED",
    weight: 4,
  });
  const ranked = rankLearningExamples({
    profileId: PROFILE_A,
    profileText: profileA,
    job,
    candidates: [looselyRelated, relevantViewed],
  });
  assert.equal(ranked[0]?.example.jobTitle, "Next.js e-commerce admin panel");
});

test("the same profile's examples are used, and another profile's are never used", () => {
  const selected = selectLearningExamples({
    profileId: PROFILE_A,
    profileText: profileA,
    job,
    candidates: [otherProfileHired, relevantReplied],
  });
  assert.ok(selected.every((r) => r.example.profileId === PROFILE_A));
  assert.ok(!selected.some((r) => r.example.jobTitle === "Next.js SaaS dashboard" && r.example.profileId === PROFILE_B));
});

test("the job itself is never returned as its own example", () => {
  const same = example({
    jobTitle: "Own job",
    jobText: job.text,
    jobTextHash: job.jobTextHash,
    jobUrlKey: null,
    status: "HIRED",
    weight: 4,
  });
  const sameKey = example({
    jobTitle: "Same key",
    jobText: job.text,
    jobTextHash: "other-hash",
    jobUrlKey: job.jobUrlKey,
    status: "HIRED",
    weight: 4,
  });
  assert.deepEqual(
    selectLearningExamples({ profileId: PROFILE_A, profileText: profileA, job, candidates: [same, sameKey] }),
    [],
  );
});

test("at most five examples are selected, best first", () => {
  const many = Array.from({ length: 9 }, (_, i) =>
    example({
      jobTitle: `Next.js SaaS dashboard ${i}`,
      jobText: "Next.js SaaS dashboard with Node.js API and PostgreSQL reporting and auth.",
      jobCategory: "Web development",
      status: "REPLIED",
      weight: 2,
      learnedAt: new Date(2026, 0, i + 1),
    }),
  );
  const selected = selectLearningExamples({ profileId: PROFILE_A, profileText: profileA, job, candidates: many });
  assert.equal(MAX_EXAMPLES, 5);
  assert.equal(selected.length, 5);
  for (let i = 1; i < selected.length; i++) {
    assert.ok(selected[i - 1].score >= selected[i].score);
  }
});

test("a custom CRM proposal is ranked like any other example", () => {
  const custom = example({
    jobTitle: "Next.js SaaS dashboard (manual entry)",
    jobText: "Next.js dashboard for a SaaS with Node.js and PostgreSQL.",
    jobCategory: "Web development",
    status: "INTERVIEW",
    weight: 3,
  });
  const selected = selectLearningExamples({ profileId: PROFILE_A, profileText: profileA, job, candidates: [custom] });
  assert.equal(selected.length, 1);
  assert.equal(selected[0].example.status, "INTERVIEW");
});

test("a job with no usable text selects nothing and does not throw", () => {
  const empty: CurrentJob = { text: "", jobTextHash: "h", category: "Other" };
  assert.deepEqual(
    selectLearningExamples({ profileId: PROFILE_A, profileText: profileA, job: empty, candidates: [relevantViewed] }),
    [],
  );
});

test("technologies are detected by canonical name", () => {
  const tech = technologiesOf("We use Next.js, nodejs, Postgres and OpenAI RAG.");
  for (const t of ["next.js", "node.js", "postgresql", "openai", "rag"]) assert.ok(tech.has(t), t);
});

test("the prompt carries the learning rules and no-copy restrictions", () => {
  const selected = selectLearningExamples({
    profileId: PROFILE_A,
    profileText: profileA,
    job,
    candidates: [relevantReplied],
  });
  const text = formatLearningContext(selected);
  assert.ok(text.startsWith(LEARNING_PROMPTS["learning-v2"]));
  assert.match(text, /Never copy a previous cover letter/);
  assert.match(text, /Never invent skills/);
  assert.match(text, /learning weight 2 of 4/);
  assert.match(text, /Previous job title: "SaaS analytics dashboard"/);
  assert.match(text, /next\.js/);
});

test("long example letters are truncated and empty selections add nothing", () => {
  const long = example({
    jobTitle: "Next.js SaaS dashboard long",
    jobText: "Next.js SaaS dashboard with Node.js and PostgreSQL.",
    jobCategory: "Web development",
    status: "REPLIED",
    weight: 2,
    coverLetter: "x".repeat(5000),
  });
  const selected = selectLearningExamples({ profileId: PROFILE_A, profileText: profileA, job, candidates: [long] });
  const text = formatLearningContext(selected);
  assert.ok(text.length < 3000, "letter excerpt must be bounded");
  assert.equal(formatLearningContext([]), "");
});
