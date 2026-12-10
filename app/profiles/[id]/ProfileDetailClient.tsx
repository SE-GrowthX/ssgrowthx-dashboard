"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

interface PortfolioItem {
  id: string;
  title: string;
  description: string;
  url: string;
  createdAt?: string;
}

interface Profile {
  id: string;
  name: string;
  title: string;
  description: string;
  hourlyRate: number;
  githubUrl?: string | null;
  portfolioUrl?: string | null;
  portfolios: PortfolioItem[];
  createdAt?: string;
  updatedAt?: string;
}

export default function ProfileDetailClient({ id }: { id: string }) {
  const router = useRouter();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modal for editing the profile
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editFormData, setEditFormData] = useState({
    name: "",
    title: "",
    description: "",
    hourlyRate: "",
    githubUrl: "",
    portfolioUrl: "",
  });

  // Modal for adding a portfolio item
  const [isPortfolioModalOpen, setIsPortfolioModalOpen] = useState(false);
  const [portfolioSubmitting, setPortfolioSubmitting] = useState(false);
  const [portfolioError, setPortfolioError] = useState<string | null>(null);
  const [portfolioData, setPortfolioData] = useState({
    title: "",
    description: "",
    url: "",
  });

  const fetchProfile = async () => {
    if (!id) return;
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(`/api/profile/${id}`);
      if (!res.ok) {
        if (res.status === 404) throw new Error("Profile not found");
        throw new Error("Failed to load profile");
      }
      const data = await res.json();
      setProfile(data);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, [id]);

  const handleOpenEditModal = () => {
    if (!profile) return;
    setEditFormData({
      name: profile.name || "",
      title: profile.title || "",
      description: profile.description || "",
      hourlyRate:
        profile.hourlyRate !== undefined ? profile.hourlyRate.toString() : "",
      githubUrl: profile.githubUrl || "",
      portfolioUrl: profile.portfolioUrl || "",
    });
    setEditError(null);
    setIsEditModalOpen(true);
  };

  const handleEditInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;
    setEditFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setEditSubmitting(true);
    setEditError(null);

    try {
      const res = await fetch(`/api/profile/${profile.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editFormData.name.trim(),
          title: editFormData.title.trim(),
          description: editFormData.description.trim(),
          hourlyRate: parseFloat(editFormData.hourlyRate),
          githubUrl: editFormData.githubUrl.trim() || null,
          portfolioUrl: editFormData.portfolioUrl.trim() || null,
        }),
      });

      const result = await res.json();

      if (!res.ok) {
        throw new Error(result.error || "Failed to update profile");
      }

      setProfile(result);
      setIsEditModalOpen(false);
    } catch (err: any) {
      setEditError(err.message || "Failed to update profile");
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleAddPortfolio = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setPortfolioSubmitting(true);
    setPortfolioError(null);

    try {
      const res = await fetch("/api/portfolio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profileId: profile.id,
          title: portfolioData.title.trim(),
          description: portfolioData.description.trim(),
          url: portfolioData.url.trim(),
        }),
      });

      const result = await res.json();

      if (!res.ok) {
        throw new Error(result.error || "Failed to add portfolio");
      }

      // Append new portfolio item
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              portfolios: [result, ...(prev.portfolios || [])],
            }
          : prev,
      );

      setIsPortfolioModalOpen(false);
      setPortfolioData({ title: "", description: "", url: "" });
    } catch (err: any) {
      setPortfolioError(err.message || "Failed to add portfolio");
    } finally {
      setPortfolioSubmitting(false);
    }
  };

  const handleDeletePortfolio = async (portfolioId: string) => {
    if (!confirm("Are you sure you want to delete this portfolio project?"))
      return;

    try {
      const res = await fetch(`/api/portfolio/${portfolioId}`, {
        method: "DELETE",
      });

      if (!res.ok) throw new Error("Failed to delete portfolio");

      setProfile((prev) =>
        prev
          ? {
              ...prev,
              portfolios: prev.portfolios.filter((p) => p.id !== portfolioId),
            }
          : prev,
      );
    } catch (err: any) {
      alert(err.message || "Could not delete portfolio");
    }
  };

  const getInitials = (name: string) => {
    if (!name) return "P";
    return name
      .split(" ")
      .map((n) => n[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase();
  };

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 pb-16">
      {/* Header bar */}
      <header className="bg-white border-b border-gray-200 px-6 py-4 shadow-xs sticky top-0 z-10">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <Link
            href="/profiles"
            className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600 hover:text-blue-800 transition-colors"
          >
            ← Back to All Profiles
          </Link>

          <Link
            href="/"
            className="text-xs text-gray-500 hover:text-gray-700 transition-colors"
          >
            Proposal Bot Home
          </Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 md:px-6 pt-8">
        {/* Loading state */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-24">
            <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
            <p className="mt-4 text-gray-500 font-medium">Loading profile...</p>
          </div>
        )}

        {/* Error state */}
        {!loading && error && (
          <div className="text-center py-20 bg-white rounded-2xl border border-red-200 p-8 max-w-md mx-auto shadow-sm">
            <div className="text-red-500 text-3xl mb-3">⚠️</div>
            <h2 className="text-xl font-bold text-gray-800 mb-2">
              Profile Not Found
            </h2>
            <p className="text-gray-600 text-sm mb-6">{error}</p>
            <button
              onClick={() => router.push("/profiles")}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-medium text-sm transition-colors cursor-pointer"
            >
              Back to Profiles
            </button>
          </div>
        )}

        {/* Profile Details Content */}
        {!loading && profile && (
          <div className="space-y-8 animate-in fade-in duration-200">
            {/* Top Profile Card */}
            <div className="bg-white rounded-2xl border border-gray-200 p-6 md:p-8 shadow-sm">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-gray-100">
                <div className="flex items-center gap-5">
                  <div className="w-20 h-20 rounded-2xl bg-blue-600 text-white font-extrabold text-2xl flex items-center justify-center shadow-md">
                    {getInitials(profile.name)}
                  </div>
                  <div>
                    <h1 className="text-2xl md:text-3xl font-extrabold text-gray-900">
                      {profile.name}
                    </h1>
                    <p className="text-blue-600 font-semibold text-base mt-1">
                      {profile.title}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="bg-emerald-50 border border-emerald-200 px-4 py-2 rounded-xl text-center">
                    <span className="block text-xs uppercase tracking-wider text-emerald-600 font-semibold">
                      Hourly Rate
                    </span>
                    <span className="text-xl font-bold text-emerald-700">
                      ${profile.hourlyRate}
                      <span className="text-sm font-normal text-emerald-600">
                        /hr
                      </span>
                    </span>
                  </div>

                  {/* Update Profile Button */}
                  <button
                    onClick={handleOpenEditModal}
                    className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-4 py-2.5 rounded-xl shadow-sm hover:shadow-md transition-all flex items-center gap-2 cursor-pointer"
                  >
                    <span>✏️</span> Update Profile
                  </button>
                </div>
              </div>

              {/* Bio / Description */}
              <div className="pt-6">
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">
                  About & Background
                </h3>
                <p className="text-gray-700 text-base leading-relaxed whitespace-pre-line">
                  {profile.description}
                </p>
              </div>

              {/* Links */}
              {(profile.githubUrl || profile.portfolioUrl) && (
                <div className="pt-6 flex flex-wrap gap-3">
                  {profile.githubUrl && (
                    <a
                      href={profile.githubUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-800 bg-gray-100 hover:bg-gray-200 px-3 py-1.5 rounded-lg transition-colors"
                    >
                      GitHub ↗
                    </a>
                  )}
                  {profile.portfolioUrl && (
                    <a
                      href={profile.portfolioUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-lg transition-colors"
                    >
                      Portfolio ↗
                    </a>
                  )}
                </div>
              )}
            </div>

            {/* Portfolios Section */}
            <div>
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-xl font-bold text-gray-900">
                    Portfolios & Case Studies
                  </h2>
                  <p className="text-sm text-gray-500">
                    {profile.portfolios?.length || 0} project
                    {(profile.portfolios?.length || 0) === 1 ? "" : "s"} linked
                    to this profile
                  </p>
                </div>

                <button
                  onClick={() => {
                    setPortfolioError(null);
                    setIsPortfolioModalOpen(true);
                  }}
                  className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-4 py-2.5 rounded-lg shadow-sm hover:shadow-md transition-all flex items-center gap-2 cursor-pointer"
                >
                  <span>+</span> Add Portfolio
                </button>
              </div>

              {/* Portfolio Grid */}
              {!profile.portfolios || profile.portfolios.length === 0 ? (
                <div className="bg-white border border-dashed border-gray-300 rounded-2xl p-10 text-center">
                  <div className="w-12 h-12 bg-gray-100 text-gray-400 rounded-full flex items-center justify-center mx-auto mb-3 text-xl">
                    📁
                  </div>
                  <h3 className="text-base font-bold text-gray-800 mb-1">
                    No Portfolios Yet
                  </h3>
                  <p className="text-gray-500 text-sm mb-4">
                    Showcase previous work and links by adding a portfolio item.
                  </p>
                  <button
                    onClick={() => setIsPortfolioModalOpen(true)}
                    className="text-sm bg-blue-50 text-blue-700 font-semibold px-4 py-2 rounded-lg hover:bg-blue-100 transition-colors cursor-pointer"
                  >
                    + Add First Portfolio
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {profile.portfolios.map((item) => (
                    <div
                      key={item.id}
                      className="bg-white rounded-xl border border-gray-200 p-6 shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3 mb-2">
                          <h4 className="text-lg font-bold text-gray-900 leading-snug">
                            {item.title}
                          </h4>
                          <button
                            onClick={() => handleDeletePortfolio(item.id)}
                            title="Delete Portfolio"
                            className="text-gray-400 hover:text-red-600 text-sm p-1 transition-colors cursor-pointer"
                          >
                            🗑️
                          </button>
                        </div>

                        <p className="text-gray-600 text-sm mb-5 leading-relaxed">
                          {item.description}
                        </p>
                      </div>

                      <div className="pt-4 border-t border-gray-100 flex items-center justify-between">
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-800 transition-colors"
                        >
                          Visit Project ↗
                        </a>
                        <span className="text-xs text-gray-400 truncate max-w-[180px]">
                          {item.url}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Edit Profile Modal */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 md:p-8 my-8 relative animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between mb-6 pb-3 border-b border-gray-100">
              <h3 className="text-xl font-bold text-gray-900">
                Update Profile
              </h3>
              <button
                onClick={() => setIsEditModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 text-2xl font-light leading-none cursor-pointer"
              >
                &times;
              </button>
            </div>

            {editError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg">
                {editError}
              </div>
            )}

            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  name="name"
                  required
                  placeholder="e.g. Md Shale Newaj"
                  value={editFormData.name}
                  onChange={handleEditInputChange}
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
                  value={editFormData.title}
                  onChange={handleEditInputChange}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black"
                />
              </div>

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
                  value={editFormData.hourlyRate}
                  onChange={handleEditInputChange}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                  About & Background (Bio) *
                </label>
                <textarea
                  name="description"
                  required
                  rows={4}
                  placeholder="Summary of skills, experience, and background..."
                  value={editFormData.description}
                  onChange={handleEditInputChange}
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
                    value={editFormData.githubUrl}
                    onChange={handleEditInputChange}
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
                    value={editFormData.portfolioUrl}
                    onChange={handleEditInputChange}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editSubmitting}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white rounded-lg text-sm font-semibold transition-colors shadow-sm cursor-pointer flex items-center gap-2"
                >
                  {editSubmitting ? "Updating..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Portfolio Modal */}
      {isPortfolioModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-gray-100">
              <h3 className="text-lg font-bold text-gray-900">
                Add Portfolio Project
              </h3>
              <button
                onClick={() => setIsPortfolioModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 text-2xl leading-none cursor-pointer"
              >
                &times;
              </button>
            </div>

            {portfolioError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg">
                {portfolioError}
              </div>
            )}

            <form onSubmit={handleAddPortfolio} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Project Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. AI-Powered SaaS Tool"
                  value={portfolioData.title}
                  onChange={(e) =>
                    setPortfolioData((p) => ({ ...p, title: e.target.value }))
                  }
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 text-black"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Description *
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder="What was built, tech stack used, key achievements..."
                  value={portfolioData.description}
                  onChange={(e) =>
                    setPortfolioData((p) => ({
                      ...p,
                      description: e.target.value,
                    }))
                  }
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 text-black"
                ></textarea>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Project Link / URL *
                </label>
                <input
                  type="url"
                  required
                  placeholder="https://..."
                  value={portfolioData.url}
                  onChange={(e) =>
                    setPortfolioData((p) => ({ ...p, url: e.target.value }))
                  }
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 text-black"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsPortfolioModalOpen(false)}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={portfolioSubmitting}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white rounded-lg text-sm font-semibold transition-colors shadow-sm cursor-pointer"
                >
                  {portfolioSubmitting ? "Saving..." : "Add Portfolio"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
