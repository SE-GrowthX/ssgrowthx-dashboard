import prisma from "@/app/lib/prisma";
import { getProfileByIdOrName } from "./profileService";

export interface CreatePortfolioInput {
  profileId?: string;
  profileName?: string;
  title: string;
  description: string;
  url: string;
}

export interface UpdatePortfolioInput {
  title?: string;
  description?: string;
  url?: string;
  profileId?: string;
}

export function formatPortfolio(p: any) {
  if (!p) return null;
  return {
    id: p.id,
    title: p.title,
    Title: p.title,
    description: p.description,
    url: p.url,
    URL: p.url,
    profileId: p.profileId,
    profile: p.profile
      ? {
          id: p.profile.id,
          name: p.profile.name,
          title: p.profile.title,
          description: p.profile.description,
          hourlyRate: p.profile.hourlyRate,
        }
      : undefined,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

export async function createPortfolio(data: CreatePortfolioInput) {
  let profileId = data.profileId;

  if (!profileId && data.profileName) {
    const profile = await getProfileByIdOrName(data.profileName);
    if (!profile) {
      throw new Error(`Profile with name '${data.profileName}' not found`);
    }
    profileId = profile.id;
  }

  if (!profileId) {
    throw new Error(
      "profileId or profileName is required to link portfolio to a profile",
    );
  }

  const profileExists = await prisma.profileDetails.findUnique({
    where: { id: profileId },
  });

  if (!profileExists) {
    throw new Error(`Profile with ID '${profileId}' not found`);
  }

  return await prisma.portfolio.create({
    data: {
      title: data.title,
      description: data.description,
      url: data.url,
      profileId: profileId,
    },
    include: {
      profile: true,
    },
  });
}

export async function getPortfolioById(id: string) {
  return await prisma.portfolio.findUnique({
    where: { id },
    include: {
      profile: true,
    },
  });
}

export async function getPortfoliosByProfile(profileIdentifier: string) {
  const profile = await getProfileByIdOrName(profileIdentifier);
  if (!profile) {
    return null;
  }

  return await prisma.portfolio.findMany({
    where: { profileId: profile.id },
    include: {
      profile: true,
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function getAllPortfolios() {
  return await prisma.portfolio.findMany({
    include: {
      profile: true,
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function updatePortfolio(
  id: string,
  data: UpdatePortfolioInput,
) {
  const existing = await prisma.portfolio.findUnique({ where: { id } });
  if (!existing) return null;

  return await prisma.portfolio.update({
    where: { id },
    data: {
      ...(data.title !== undefined && { title: data.title }),
      ...(data.description !== undefined && { description: data.description }),
      ...(data.url !== undefined && { url: data.url }),
      ...(data.profileId !== undefined && { profileId: data.profileId }),
    },
    include: {
      profile: true,
    },
  });
}

export async function deletePortfolio(id: string) {
  const existing = await prisma.portfolio.findUnique({ where: { id } });
  if (!existing) return null;

  return await prisma.portfolio.delete({
    where: { id },
  });
}

