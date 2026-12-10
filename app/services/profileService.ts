import prisma from "@/app/lib/prisma";

export interface CreateProfileInput {
  name: string;
  title: string;
  description: string;
  hourlyRate: number | string;
  githubUrl?: string | null;
  portfolioUrl?: string | null;
  portfolios?:
    | Array<{
        title: string;
        description: string;
        url: string;
      }>
    | {
        title: string;
        description: string;
        url: string;
      };
}

export interface UpdateProfileInput {
  name?: string;
  title?: string;
  description?: string;
  hourlyRate?: number | string;
  githubUrl?: string | null;
  portfolioUrl?: string | null;
}

// Empty values become null; bare domains get https:// prepended.
function normalizeUrl(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = String(value).trim();
  if (!trimmed) return null;
  try {
    return new URL(
      /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`,
    ).toString();
  } catch {
    throw new Error(`Invalid URL: ${trimmed}`);
  }
}

export function formatProfileResponse(profile: any, singlePortfolio = false) {
  if (!profile) return null;

  const formattedPortfolios = (profile.portfolios || []).map((p: any) => ({
    id: p.id,
    title: p.title,
    Title: p.title,
    description: p.description,
    url: p.url,
    URL: p.url,
    profileId: p.profileId,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  }));

  const singlePort =
    formattedPortfolios.length > 0 ? formattedPortfolios[0] : null;

  return {
    id: profile.id,
    name: profile.name,
    title: profile.title,
    Title: profile.title,
    description: profile.description,
    hourlyRate: profile.hourlyRate,
    githubUrl: profile.githubUrl ?? null,
    portfolioUrl: profile.portfolioUrl ?? null,
    portfolios: singlePortfolio ? singlePort : formattedPortfolios,
    portfolio: singlePort,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
  };
}

export async function createProfile(data: CreateProfileInput) {
  const hourlyRateNumber =
    typeof data.hourlyRate === "number"
      ? data.hourlyRate
      : parseFloat(data.hourlyRate);

  if (isNaN(hourlyRateNumber)) {
    throw new Error("hourlyRate must be a valid number");
  }

  let portfolioCreateList: Array<{
    title: string;
    description: string;
    url: string;
  }> = [];

  if (data.portfolios) {
    if (Array.isArray(data.portfolios)) {
      portfolioCreateList = data.portfolios.map((p: any) => ({
        title: p.title || p.Title || "",
        description: p.description || "",
        url: p.url || p.URL || "",
      }));
    } else if (typeof data.portfolios === "object") {
      portfolioCreateList = [
        {
          title:
            (data.portfolios as any).title ||
            (data.portfolios as any).Title ||
            "",
          description: (data.portfolios as any).description || "",
          url:
            (data.portfolios as any).url ||
            (data.portfolios as any).URL ||
            "",
        },
      ];
    }
  }

  return await prisma.profileDetails.create({
    data: {
      name: data.name,
      title: data.title,
      description: data.description,
      hourlyRate: hourlyRateNumber,
      githubUrl: normalizeUrl(data.githubUrl),
      portfolioUrl: normalizeUrl(data.portfolioUrl),
      ...(portfolioCreateList.length > 0 && {
        portfolios: {
          create: portfolioCreateList,
        },
      }),
    },
    include: {
      portfolios: true,
    },
  });
}

export async function getProfileByIdOrName(identifier: string) {
  return await prisma.profileDetails.findFirst({
    where: {
      OR: [
        { id: identifier },
        { name: identifier },
        { name: { equals: identifier, mode: "insensitive" } },
      ],
    },
    include: {
      portfolios: {
        orderBy: { createdAt: "desc" },
      },
    },
  });
}

export async function getAllProfiles() {
  return await prisma.profileDetails.findMany({
    include: {
      portfolios: {
        orderBy: { createdAt: "desc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function updateProfile(
  identifier: string,
  data: UpdateProfileInput,
) {
  const existing = await getProfileByIdOrName(identifier);
  if (!existing) {
    return null;
  }

  const updateData: any = {};
  if (data.name !== undefined) updateData.name = data.name;
  if (data.title !== undefined) updateData.title = data.title;
  if (data.description !== undefined) updateData.description = data.description;
  if (data.hourlyRate !== undefined) {
    const rate =
      typeof data.hourlyRate === "number"
        ? data.hourlyRate
        : parseFloat(data.hourlyRate);
    if (isNaN(rate)) {
      throw new Error("hourlyRate must be a valid number");
    }
    updateData.hourlyRate = rate;
  }
  if (data.githubUrl !== undefined) {
    updateData.githubUrl = normalizeUrl(data.githubUrl);
  }
  if (data.portfolioUrl !== undefined) {
    updateData.portfolioUrl = normalizeUrl(data.portfolioUrl);
  }

  return await prisma.profileDetails.update({
    where: { id: existing.id },
    data: updateData,
    include: {
      portfolios: {
        orderBy: { createdAt: "desc" },
      },
    },
  });
}

export async function deleteProfile(identifier: string) {
  const existing = await getProfileByIdOrName(identifier);
  if (!existing) {
    return null;
  }

  return await prisma.profileDetails.delete({
    where: { id: existing.id },
  });
}

