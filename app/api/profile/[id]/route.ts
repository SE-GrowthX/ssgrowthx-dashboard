import { NextRequest, NextResponse } from "next/server";
import {
  deleteProfile,
  formatProfileResponse,
  getProfileByIdOrName,
  updateProfile,
} from "@/app/services/profileService";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const identifier = decodeURIComponent(id);
    const single = req.nextUrl.searchParams.get("single") === "true";

    const profile = await getProfileByIdOrName(identifier);
    if (!profile) {
      return NextResponse.json(
        { error: "Profile not found" },
        { status: 404 },
      );
    }

    return NextResponse.json(formatProfileResponse(profile, single));
  } catch (error: any) {
    console.error("GET /api/profile/[id] error:", error);
    return NextResponse.json(
      { error: error?.message || "Internal server error" },
      { status: 500 },
    );
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const identifier = decodeURIComponent(id);
    const body = await req.json();

    const actualTitle =
      body.title !== undefined ? body.title : body.Title;

    const updated = await updateProfile(identifier, {
      ...(body.name !== undefined && { name: body.name }),
      ...(actualTitle !== undefined && { title: actualTitle }),
      ...(body.description !== undefined && {
        description: body.description,
      }),
      ...(body.hourlyRate !== undefined && {
        hourlyRate: body.hourlyRate,
      }),
      ...(body.githubUrl !== undefined && { githubUrl: body.githubUrl }),
      ...(body.portfolioUrl !== undefined && {
        portfolioUrl: body.portfolioUrl,
      }),
    });

    if (!updated) {
      return NextResponse.json(
        { error: "Profile not found" },
        { status: 404 },
      );
    }

    return NextResponse.json(formatProfileResponse(updated));
  } catch (error: any) {
    console.error("PUT /api/profile/[id] error:", error);
    return NextResponse.json(
      { error: error?.message || "Internal server error" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const identifier = decodeURIComponent(id);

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
    console.error("DELETE /api/profile/[id] error:", error);
    return NextResponse.json(
      { error: error?.message || "Internal server error" },
      { status: 500 },
    );
  }
}

