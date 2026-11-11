import "dotenv/config";
import prisma from "../lib/prisma";

async function main() {
  console.log("🌱 Seeding profiles and portfolios...");

  const profilesData = [
    {
      name: "Md Shale Newaj",
      title: "Senior Full Stack Engineer",
      description:
        "Full stack engineer with 5+ years of experience in React, Next.js, Node.js, TypeScript, and cloud deployments.",
      hourlyRate: 40.0,
      portfolios: [
        {
          title: "Proposal Analysis & Writing Bot",
          description:
            "AI-powered proposal analysis tool helping freelancers optimize their Upwork and client proposals.",
          url: "https://github.com/newaj/proposal-bot",
        },
        {
          title: "Enterprise ERP Dashboard",
          description:
            "Scalable microservices-based dashboard with real-time analytics and inventory control.",
          url: "https://example.com/erp-dashboard",
        },
      ],
    },
    {
      name: "Rakibul Islam",
      title: "Frontend Architect & UI/UX Specialist",
      description:
        "Passionate frontend developer specialized in high-performance web applications, Tailwind CSS, and interactive UX.",
      hourlyRate: 35.0,
      portfolios: [
        {
          title: "FinTech Banking Mobile Web App",
          description:
            "Secure, responsive banking interface with real-time transfer tracking and interactive charts.",
          url: "https://github.com/rakibul/fintech-app",
        },
      ],
    },
    {
      name: "Irfanul Alam",
      title: "AI Engineer & Python Backend Specialist",
      description:
        "AI/ML engineer specializing in LLM integrations, OpenAI/OpenRouter APIs, RAG pipelines, and scalable APIs.",
      hourlyRate: 45.0,
      portfolios: [
        {
          title: "Multi-Agent LLM Orchestrator",
          description:
            "Autonomous multi-agent system coordinating research, drafting, and code generation.",
          url: "https://github.com/irfan/agent-orchestrator",
        },
      ],
    },
  ];

  for (const item of profilesData) {
    const { portfolios, ...profile } = item;

    const existing = await prisma.profileDetails.findUnique({
      where: { name: profile.name },
    });

    if (!existing) {
      const created = await prisma.profileDetails.create({
        data: {
          ...profile,
          portfolios: {
            create: portfolios,
          },
        },
      });
      console.log(`✅ Created profile for ${created.name}`);
    } else {
      console.log(`ℹ️ Profile for ${profile.name} already exists.`);
    }
  }

  console.log("✨ Seeding completed!");
}

main()
  .then(async () => {
    await prisma.$disconnect();
    process.exit(0);
  })
  .catch(async (e) => {
    console.error("❌ Seeding failed:", e);
    await prisma.$disconnect();
    process.exit(1);
  });

