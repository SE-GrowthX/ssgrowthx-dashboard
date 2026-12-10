import { NextRequest, NextResponse } from "next/server";
import {
  createProfile,
  formatProfileResponse,
  getAllProfiles,
  getProfileByIdOrName,
  updateProfile,
  deleteProfile,
} from "@/app/services/profileService";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = req.nextUrl;
    const id = searchParams.get("id");
    const name = searchParams.get("name");
    const identifier = id || name;
    const single = searchParams.get("single") === "true";

    if (identifier) {
      const profile = await getProfileByIdOrName(identifier);
      if (!profile) {
        return NextResponse.json(
          { error: "Profile not found" },
          { status: 404 },
        );
      }
      return NextResponse.json(formatProfileResponse(profile, single));
    }

    const profiles = await getAllProfiles();
    const formatted = profiles.map((p) => formatProfileResponse(p, single));
    return NextResponse.json(formatted);
  } catch (error: any) {
    console.error("GET /api/profile error:", error);
    return NextResponse.json(
      { error: error?.message || "Internal server error" },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      name,
      title,
      Title,
      description,
      hourlyRate,
      githubUrl,
      portfolioUrl,
      portfolios,
    } = body;

    const actualTitle = title || Title;

    if (!name || !actualTitle || !description || hourlyRate === undefined) {
      return NextResponse.json(
        {
          error:
            "Missing required fields: name, title (or Title), description, hourlyRate",
        },
        { status: 400 },
      );
    }

    const newProfile = await createProfile({
      name,
      title: actualTitle,
      description,
      hourlyRate,
      githubUrl,
      portfolioUrl,
      portfolios,
    });

    return NextResponse.json(formatProfileResponse(newProfile), { status: 201 });
  } catch (error: any) {
    console.error("POST /api/profile error:", error);
    // Handle Prisma unique constraint violation (code P2002)
    if (error?.code === "P2002") {
      return NextResponse.json(
        { error: "A profile with this name already exists" },
        { status: 409 },
      );
    }

    return NextResponse.json(
      { error: error?.message || "Internal server error" },
      { status: 500 },
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      id,
      name,
      title,
      Title,
      description,
      hourlyRate,
      githubUrl,
      portfolioUrl,
    } = body;
    const identifier = id || name;

    if (!identifier) {
      return NextResponse.json(
        { error: "Either 'id' or 'name' is required to update a profile" },
        { status: 400 },
      );
    }

    const actualTitle = title !== undefined ? title : Title;

    const updated = await updateProfile(identifier, {
      ...(name && id && { name }),
      ...(actualTitle !== undefined && { title: actualTitle }),
      ...(description !== undefined && { description }),
      ...(hourlyRate !== undefined && { hourlyRate }),
      ...(githubUrl !== undefined && { githubUrl }),
      ...(portfolioUrl !== undefined && { portfolioUrl }),
    });

    if (!updated) {
      return NextResponse.json(
        { error: "Profile not found" },
        { status: 404 },
      );
    }

    return NextResponse.json(formatProfileResponse(updated));
  } catch (error: any) {
    console.error("PUT /api/profile error:", error);
    return NextResponse.json(
      { error: error?.message || "Internal server error" },
      { status: 500 },
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = req.nextUrl;
    let identifier = searchParams.get("id") || searchParams.get("name");

    if (!identifier) {
      try {
        const body = await req.json();
        identifier = body?.id || body?.name;
      } catch {
        // empty body ok
      }
    }

    if (!identifier) {
      return NextResponse.json(
        { error: "Either 'id' or 'name' is required to delete a profile" },
        { status: 400 },
      );
    }

    const deleted = await deleteProfile(identifier);
    if (!deleted) {
      return NextResponse.json(
        { error: "Profile not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      message: "Profile deleted successfully",
      id: deleted.id,
      name: deleted.name,
    });
  } catch (error: any) {
    console.error("DELETE /api/profile error:", error);
    return NextResponse.json(
      { error: error?.message || "Internal server error" },
      { status: 500 },
    );
  }
}

