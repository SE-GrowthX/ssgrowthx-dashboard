import { NextRequest, NextResponse } from "next/server";
import {
  deletePortfolio,
  formatPortfolio,
  getPortfolioById,
  updatePortfolio,
} from "@/app/services/portfolioService";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const portfolio = await getPortfolioById(id);

    if (!portfolio) {
      return NextResponse.json(
        { error: "Portfolio not found" },
        { status: 404 },
      );
    }

    return NextResponse.json(formatPortfolio(portfolio));
  } catch (error: any) {
    console.error("GET /api/portfolio/[id] error:", error);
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
    const body = await req.json();
    const { title, Title, description, url, URL, profileId } = body;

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
    console.error("PUT /api/portfolio/[id] error:", error);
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
    console.error("DELETE /api/portfolio/[id] error:", error);
    return NextResponse.json(
      { error: error?.message || "Internal server error" },
      { status: 500 },
    );
  }
}

