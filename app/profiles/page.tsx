"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

interface PortfolioItem {
  id: string;
  title: string;
  description: string;
  url: string;
}

interface Profile {
  id: string;
  name: string;
  title: string;
  description: string;
  hourlyRate: number;
  githubUrl?: string | null;
  portfolioUrl?: string | null;
  portfolios?: PortfolioItem[];
}

export default function ProfilesPage() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    name: "",
    title: "",
    description: "",
    hourlyRate: "",
    githubUrl: "",
    portfolioUrl: "",
    portfolioTitle: "",
    portfolioDescription: "",
    portfolioProjectUrl: "",
  });

  const fetchProfiles = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/profile");
      if (!res.ok) throw new Error("Failed to fetch profiles");
      const data = await res.json();
      setProfiles(Array.isArray(data) ? data : []);
    } catch (err: any) {
      console.error(err);
      setError("Failed to load profiles");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfiles();
  }, []);

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleCreateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const payload: any = {
        name: formData.name.trim(),
        title: formData.title.trim(),
        description: formData.description.trim(),
        hourlyRate: parseFloat(formData.hourlyRate),
        githubUrl: formData.githubUrl.trim() || null,
        portfolioUrl: formData.portfolioUrl.trim() || null,
      };

      if (
        formData.portfolioTitle.trim() &&
        formData.portfolioProjectUrl.trim()
      ) {
        payload.portfolios = [
          {
            title: formData.portfolioTitle.trim(),
            description: formData.portfolioDescription.trim(),
            url: formData.portfolioProjectUrl.trim(),
          },
        ];
      }

      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const result = await res.json();

      if (!res.ok) {
        throw new Error(result.error || "Failed to create profile");
      }

      // Prepend or refresh list
      setProfiles((prev) => [result, ...prev]);
      setIsModalOpen(false);
      setFormData({
        name: "",
        title: "",
        description: "",
        hourlyRate: "",
        githubUrl: "",
        portfolioUrl: "",
        portfolioTitle: "",
        portfolioDescription: "",
        portfolioProjectUrl: "",
      });
    } catch (err: any) {
      setError(err.message || "Failed to create profile");
    } finally {
      setSubmitting(false);
    }
  };

  const getInitials = (name: string) => {
    if (!name) return "P";
    return name
      .split(" ")
      .map((part) => part[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase();
  };

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 flex flex-col">
      {/* Top Navigation */}
      <header className="w-full bg-white border-b border-gray-200 px-6 py-4 shadow-sm flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="text-sm font-medium text-gray-600 hover:text-blue-600 transition-colors flex items-center gap-1"
          >
            ← Back to Home
          </Link>
          <span className="text-gray-300">|</span>
          <h1 className="text-xl font-bold text-gray-800">
            Freelancer Profile Dashboard
          </h1>
        </div>

        <button
          onClick={() => {
            setError(null);
            setIsModalOpen(true);
          }}
          className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-5 py-2.5 rounded-lg shadow-md hover:shadow-lg transition-all flex items-center gap-2 cursor-pointer"
        >
          <span className="text-lg leading-none">+</span> Create Profile
        </button>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-6xl w-full mx-auto p-6 md:p-10 flex flex-col items-center">
        {/* Header Section */}
        <div className="text-center mb-10 max-w-2xl">
          <h2 className="text-3xl font-extrabold text-gray-900 mb-2">
            Team Profiles & Portfolios
          </h2>
          <p className="text-gray-600 text-sm md:text-base">
            Select any profile card below to view detailed bios, hourly rates,
            and portfolio projects. Click &quot;Create Profile&quot; to add a new
            freelancer.
          </p>
        </div>

        {/* Loading & Error States */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
            <p className="mt-4 text-gray-500 font-medium">Loading profiles...</p>
          </div>
        )}

        {!loading && profiles.length === 0 && (
          <div className="text-center py-16 bg-white border border-dashed border-gray-300 rounded-2xl p-10 max-w-md w-full shadow-sm">
            <div className="w-14 h-14 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl font-bold">
              👤
            </div>
            <h3 className="text-lg font-bold text-gray-800 mb-1">
              No profiles found
            </h3>
            <p className="text-gray-500 text-sm mb-6">
              Get started by creating your first team profile.
            </p>
            <button
              onClick={() => setIsModalOpen(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white font-medium px-4 py-2 rounded-lg transition-colors cursor-pointer"
            >
              + Create First Profile
            </button>
          </div>
        )}

        {/* Profiles Grid - Centered in Page */}
        {!loading && profiles.length > 0 && (
          <div className="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 justify-center">
            {profiles.map((profile) => (
              <Link
                key={profile.id}
                href={`/profiles/${profile.id}`}
                className="group bg-white rounded-xl border border-gray-200 hover:border-blue-500 p-6 shadow-sm hover:shadow-xl transition-all duration-200 flex flex-col justify-between cursor-pointer relative overflow-hidden"
              >
                {/* Accent top border on hover */}
                <div className="absolute top-0 left-0 right-0 h-1 bg-transparent group-hover:bg-blue-600 transition-all"></div>

                <div>
                  {/* Top card row: Avatar & Hourly Rate */}
                  <div className="flex items-start justify-between mb-4">
                    <div className="w-14 h-14 rounded-full bg-blue-100 text-blue-700 font-bold flex items-center justify-center text-lg shadow-inner group-hover:bg-blue-600 group-hover:text-white transition-colors">
                      {getInitials(profile.name)}
                    </div>
                    <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold px-2.5 py-1 rounded-full">
                      ${profile.hourlyRate}/hr
                    </span>
                  </div>

                  {/* Name & Title */}
                  <h3 className="text-xl font-bold text-gray-900 group-hover:text-blue-600 transition-colors line-clamp-1">
                    {profile.name}
                  </h3>
                  <p className="text-blue-600 font-medium text-sm mb-3 line-clamp-1">
                    {profile.title}
                  </p>

                  {/* Description preview */}
                  <p className="text-gray-600 text-sm line-clamp-3 mb-4 leading-relaxed">
                    {profile.description}
                  </p>
                </div>

                {/* Footer of card */}
                <div className="pt-4 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                  <span className="flex items-center gap-1 font-medium">
                    📁 {profile.portfolios?.length || 0} Portfolio
                    {(profile.portfolios?.length || 0) === 1 ? "" : "s"}
                  </span>
                  <span className="text-blue-600 font-semibold group-hover:translate-x-1 transition-transform flex items-center gap-1">
                    View Profile →
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>

      {/* Create Profile Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 md:p-8 my-8 relative animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between mb-6 pb-3 border-b border-gray-100">
              <h3 className="text-xl font-bold text-gray-900">
                Create New Profile
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 text-2xl font-light leading-none cursor-pointer"
              >
                &times;
              </button>
            </div>

            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg">
                {error}
              </div>
            )}

            <form onSubmit={handleCreateProfile} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  name="name"
                  required
                  placeholder="e.g. Md Shale Newaj"
                  value={formData.name}
                  onChange={handleInputChange}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Professional Title *
                </label>
                <input
                  type="text"
                  name="title"
                  required
                  placeholder="e.g. Senior Full Stack Engineer"
                  value={formData.title}
                  onChange={handleInputChange}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                    Hourly Rate ($/hr) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    name="hourlyRate"
                    required
                    placeholder="e.g. 40"
                    value={formData.hourlyRate}
                    onChange={handleInputChange}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Description / Bio *
                </label>
                <textarea
                  name="description"
                  required
                  rows={3}
                  placeholder="Brief summary of skills, experience, and technologies..."
                  value={formData.description}
                  onChange={handleInputChange}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black"
                ></textarea>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                    GitHub URL
                  </label>
                  <input
                    type="text"
                    inputMode="url"
                    name="githubUrl"
                    placeholder="e.g. https://github.com/username"
                    value={formData.githubUrl}
                    onChange={handleInputChange}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                    Portfolio URL
                  </label>
                  <input
                    type="text"
                    inputMode="url"
                    name="portfolioUrl"
                    placeholder="e.g. https://yourportfolio.com"
                    value={formData.portfolioUrl}
                    onChange={handleInputChange}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black"
                  />
                </div>
              </div>

              {/* Optional initial portfolio item */}
              <div className="pt-3 border-t border-gray-100">
                <p className="text-xs font-bold text-blue-700 uppercase tracking-wider mb-2">
                  Optional: Add First Portfolio Project
                </p>

                <div className="space-y-3">
                  <input
                    type="text"
                    name="portfolioTitle"
                    placeholder="Project Title (e.g. E-Commerce Platform)"
                    value={formData.portfolioTitle}
                    onChange={handleInputChange}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 text-black"
                  />
                  <input
                    type="text"
                    name="portfolioDescription"
                    placeholder="Project Description (e.g. Next.js, Stripe, PostgreSQL)"
                    value={formData.portfolioDescription}
                    onChange={handleInputChange}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 text-black"
                  />
                  <input
                    type="url"
                    name="portfolioProjectUrl"
                    placeholder="Project URL (e.g. https://github.com/...)"
                    value={formData.portfolioProjectUrl}
                    onChange={handleInputChange}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 text-black"
                  />
                </div>
              </div>

              {/* Buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white rounded-lg text-sm font-semibold transition-colors shadow-sm cursor-pointer flex items-center gap-2"
                >
                  {submitting ? "Saving..." : "Create Profile"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
