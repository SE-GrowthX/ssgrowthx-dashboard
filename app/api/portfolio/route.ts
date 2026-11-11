import { NextRequest, NextResponse } from "next/server";
import {
  createPortfolio,
  formatPortfolio,
  getAllPortfolios,
  getPortfoliosByProfile,
  updatePortfolio,
  deletePortfolio,
} from "@/app/services/portfolioService";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = req.nextUrl;
    const profileId = searchParams.get("profileId");
    const profileName = searchParams.get("profileName");
    const profileIdentifier = profileId || profileName;

    if (profileIdentifier) {
      const portfolios = await getPortfoliosByProfile(profileIdentifier);
      if (portfolios === null) {
        return NextResponse.json(
          { error: "Profile not found" },
          { status: 404 },
        );
      }
      return NextResponse.json(portfolios.map(formatPortfolio));
    }

    const all = await getAllPortfolios();
    return NextResponse.json(all.map(formatPortfolio));
  } catch (error: any) {
    console.error("GET /api/portfolio error:", error);
    return NextResponse.json(
      { error: error?.message || "Internal server error" },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { profileId, profileName, title, Title, description, url, URL } = body;

    const actualTitle = title || Title;
    const actualUrl = url || URL;

    if (!actualTitle || !description || !actualUrl) {
      return NextResponse.json(
        {
          error:
            "Missing required fields: title (or Title), description, url (or URL)",
        },
        { status: 400 },
      );
    }

    if (!profileId && !profileName) {
      return NextResponse.json(
        {
          error:
            "Either 'profileId' or 'profileName' is required to associate portfolio with a profile",
        },
        { status: 400 },
      );
    }

    const created = await createPortfolio({
      profileId,
      profileName,
      title: actualTitle,
      description,
      url: actualUrl,
    });

    return NextResponse.json(formatPortfolio(created), { status: 201 });
  } catch (error: any) {
    console.error("POST /api/portfolio error:", error);
    const status = error.message?.includes("not found") ? 404 : 400;
    return NextResponse.json(
      { error: error?.message || "Internal server error" },
      { status },
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const { id, title, Title, description, url, URL, profileId } = body;

    if (!id) {
      return NextResponse.json(
        { error: "'id' is required to update a portfolio" },
        { status: 400 },
      );
    }

    const actualTitle = title !== undefined ? title : Title;
    const actualUrl = url !== undefined ? url : URL;

    const updated = await updatePortfolio(id, {
      ...(actualTitle !== undefined && { title: actualTitle }),
      ...(description !== undefined && { description }),
      ...(actualUrl !== undefined && { url: actualUrl }),
      ...(profileId !== undefined && { profileId }),
    });

    if (!updated) {
      return NextResponse.json(
        { error: "Portfolio not found" },
        { status: 404 },
      );
    }

    return NextResponse.json(formatPortfolio(updated));
  } catch (error: any) {
    console.error("PUT /api/portfolio error:", error);
    return NextResponse.json(
      { error: error?.message || "Internal server error" },
      { status: 500 },
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = req.nextUrl;
    let id = searchParams.get("id");

    if (!id) {
      try {
        const body = await req.json();
        id = body?.id;
      } catch {
        // empty body ok
      }
    }

    if (!id) {
      return NextResponse.json(
        { error: "'id' is required to delete a portfolio" },
        { status: 400 },
      );
    }

    const deleted = await deletePortfolio(id);
    if (!deleted) {
      return NextResponse.json(
        { error: "Portfolio not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      message: "Portfolio deleted successfully",
      id: deleted.id,
      title: deleted.title,
    });
  } catch (error: any) {
    console.error("DELETE /api/portfolio error:", error);
    return NextResponse.json(
      { error: error?.message || "Internal server error" },
      { status: 500 },
    );
  }
}

