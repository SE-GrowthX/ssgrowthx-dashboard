"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

export default function Home() {
  const [loading, setLoading] = useState(false);
  const [reply, setReply] = useState("");
  const [modal, setmodal] = useState(false);
  const [profiles, setProfiles] = useState<any[]>([]);

  useEffect(() => {
    fetch("/api/profile")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setProfiles(data);
      })
      .catch((err) => console.error("Failed to load profiles:", err));
  }, []);

  const handleSubmit = async (e: any) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const profile = formData.get("profile");
    const proposal = formData.get("proposal");

    try {
      setLoading(true);
      setReply("");

      const response = await fetch("/api", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ profile, proposal }),
      });

      const data = await response.json();

      console.log("API response:", data);

      if (response.ok) {
        setmodal(true);
        setReply(data.reply);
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
            width={600}
            height={100}
          />
          <div className="w-full max-w-4xl flex flex-col sm:flex-row items-center justify-between gap-4 py-4">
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

            <div className="bg-gray-50 border border-gray-200 rounded-lg p-6 overflow-auto max-h-[60vh] text-black">
              <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed">
                {reply}
              </pre>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
