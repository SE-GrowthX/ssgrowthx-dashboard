"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

export default function Home() {
  const [loading, setLoading] = useState(false);
  const [reply, setReply] = useState("");
  const [modal, setmodal] = useState(false);
  const [profiles, setProfiles] = useState<any[]>([]);
  // State for split analysis & proposal
  const [analysis, setAnalysis] = useState("");
  const [proposal, setProposal] = useState("");
  // State for highlighted analysis HTML
  const [analysisHtml, setAnalysisHtml] = useState("");

  useEffect(() => {
    fetch("/api/profile")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setProfiles(data);
      })
      .catch((err) => console.error("Failed to load profiles:", err));
  }, []);



  // Separator must match server side constant
  const SEPARATOR = "---PROPOSAL---";

  const handleSubmit = async (e: any) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const profile = formData.get("profile");
    const proposalInput = formData.get("proposal");

    try {
      setLoading(true);
      setReply("");
      setAnalysis("");
      setProposal("");
      setAnalysisHtml("");

      const response = await fetch("/api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile, proposal: proposalInput }),
      });

      const data = await response.json();

      console.log("API response:", data);

      if (response.ok) {
        // Split the reply into analysis and proposal parts
        const parts = data.reply.split(SEPARATOR);
        setAnalysis(parts[0].trim());
        setProposal(parts[1] ? parts[1].trim() : "");
        const rawAnalysis = parts[0].trim();
        const rawProposal = parts[1] ? parts[1].trim() : "";
        // Highlight key sections in analysis
        const highlighted = rawAnalysis
          .replace(/Match Score/gi, '<strong style="color:#d9534f">Match Score</strong>')
          .replace(/Skills match/gi, '<strong style="color:#d9534f">Skills match</strong>')
          .replace(/Relevant project experience/gi, '<strong style="color:#d9534f">Relevant project experience</strong>')
          .replace(/Budget\/rate fit/gi, '<strong style="color:#d9534f">Budget/rate fit</strong>')
          .replace(/Client quality/gi, '<strong style="color:#d9534f">Client quality</strong>')
          .replace(/Red flags/gi, '<strong style="color:#d9534f">Red flags</strong>');
        setAnalysis(rawAnalysis);
        setAnalysisHtml(highlighted);
        setProposal(rawProposal);
        setmodal(true);
      } else {
        const errMsg =
          typeof data.error === "string"
            ? data.error
            : data.error?.message || JSON.stringify(data.error) || "API request failed";
        throw new Error(errMsg);
      }
    } catch (error: any) {
      console.error(error);
      setReply(error.message || "Something went wrong!");
      setmodal(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {!modal ? (
        <div className="w-screen min-h-screen flex flex-col items-center justify-center bg-zinc-50 font-sans dark:bg-white pb-8 px-8">
          <Image
            loading="eager"
            src="/SEGX-logo.png"
            alt="Proposal Analysis and Proposal Writing Agent"
            width={500}
            height={200}
            className="w-[300px] h-auto"
          />
          <div className="w-full max-w-4xl flex flex-col sm:flex-row items-center justify-between gap-4 py-8">
            <h1 className="text-2xl md:text-3xl font-bold text-blue-900">
              Proposal Analysis & Writing Agent
            </h1>
            <Link
              href="/profiles"
              className="bg-blue-600 hover:bg-blue-700 text-white font-medium px-4 py-2 rounded-lg text-sm transition-colors shadow-xs"
            >
              Manage Profiles & Portfolios →
            </Link>
          </div>

          <form
            onSubmit={handleSubmit}
            method="POST"
            className="w-full max-w-4xl border border-gray-300 rounded p-6 bg-white shadow-md"
          >
            <label htmlFor="profile" className="block text-black font-bold mb-2">
              Select Profile:
            </label>
            <select
              id="profile"
              name="profile"
              className="w-full border border-gray-300 rounded px-3 py-2 mb-4 text-black bg-white"
            >
              {profiles.length > 0 ? (
                profiles.map((p) => (
                  <option key={p.id} value={p.name}>
                    {p.name} - {p.title} (${p.hourlyRate}/hr)
                  </option>
                ))
              ) : (
                <>
                  <option value="Md Shale Newaj">Md Shale Newaj</option>
                  <option value="Rakibul Islam">Rakibul Islam</option>
                  <option value="Irfanul Alam">Irfanul Alam</option>
                </>
              )}
            </select>

            <label htmlFor="proposal" className="block text-black font-bold mb-2">
              Job Description or Proposal:
            </label>
            <textarea
              id="proposal"
              name="proposal"
              rows={12}
              required
              placeholder="Paste Client Job Description or your drafted proposal here..."
              className="w-full border border-gray-300 rounded px-3 py-2 mb-4 text-black"
            ></textarea>

            <button
              type="submit"
              disabled={loading}
              className="bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-bold py-2.5 px-6 rounded-lg transition-colors cursor-pointer"
            >
              {loading ? "Analyzing..." : "Analyze the Job"}
            </button>
          </form>
        </div>
      ) : (
        <div className="w-screen min-h-screen flex flex-col items-center justify-center bg-zinc-50 font-sans dark:bg-white p-8">
          <div className="w-full max-w-3xl bg-white border border-gray-300 rounded-xl p-8 shadow-lg">
            <div className="flex items-center justify-between pb-4 border-b border-gray-200 mb-6">
              <h2 className="text-2xl font-bold text-blue-900">
                Proposal Analysis Results
              </h2>
              <button
                onClick={() => setmodal(false)}
                className="bg-gray-100 hover:bg-gray-200 text-gray-800 text-sm font-semibold px-4 py-2 rounded-lg transition-colors cursor-pointer"
              >
                ← Analyze Another
              </button>
            </div>

            {/* Analysis Section */}
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-6 overflow-auto max-h-[40vh] text-black mb-4">
              {analysisHtml ? (
                <div className="whitespace-pre-wrap font-sans text-sm leading-relaxed" dangerouslySetInnerHTML={{ __html: analysisHtml }} />
              ) : (
                <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed">
                  {(analysis || "(no analysis)")}
                </pre>
              )}
            </div>

            {/* Proposal Copy Section */}
            {proposal && (
              <div className="relative">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(proposal).then(() => {
                      // optional toast/feedback can be added later
                      alert('Proposal copied to clipboard');
                    });
                  }}
                  className="absolute top-2 right-6 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium px-2 py-1 rounded"
                >
                  Copy
                </button>
                <pre className="whitespace-pre-wrap font-mono text-sm text-black bg-gray-100 border border-gray-300 rounded p-4 overflow-auto max-h-[40vh]">
                  {proposal}
                </pre>
              </div>
            )}
          </div>
        </div>

      )}
    </>
  );
}
