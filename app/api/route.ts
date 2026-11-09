import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const { profile, proposal } = await req.json();

    if (!profile || !proposal) {
      return NextResponse.json(
        { error: "Profile and proposal are required" },
        { status: 400 },
      );
    }


    if(profile === "Md Shale Newaj"){
        console.log("Profile is shale");
    }else if (profile === "Rakibul Islam") {
      console.log("Profile is rakibul");
    }else if (profile === "Irfanul Alam") {
      console.log("Profile is irfanul");
    }else{
        console.log("Please Select a profile")
    }


    const response = await fetch(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.OPEN_ROUTER_API}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: `${process.env.MODEL}`,
          messages: [
            {
              role: "system",
              content: `
                You are a helpful assistant that analyzes proposals and provides feedback.
                Your Response will be presented in a JSON format with the following structure:
                {
                  "summary": "A brief summary of the proposal.",
                    "strengths": ["List of strengths of the proposal."],
                    "weaknesses": ["List of weaknesses of the proposal."],
                    "recommendation": "Your recommendation regarding the proposal (e.g., approve, reject, needs revision)."
            }

                `,
            },
            {
                role: "developer",
                content: `
                You are a developer that will analyze the proposal and provide feedback in a JSON format.
                `
            },
            {
              role: "user",
              content: `Profile: ${profile}\nProposal: ${proposal}`,
            },
          ],
        }),
      },
    );

    if (!response.ok) {
      const error = await response.json();
      return NextResponse.json(error, {
        status: response.status,
      });
    }

    const data = await response.json();

    return NextResponse.json({
      reply: data.choices[0].message.content,
    });
  } catch (error) {
    console.error("OpenRouter Error:", error);

    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 },
    );
  }
}
