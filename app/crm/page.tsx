"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatDateTime, StatusBadge } from "@/app/components/proposalParts";
import {
  PROPOSAL_STATUSES,
  STATUS_META,
  type ProposalStatus,
  type ProposalType,
} from "@/app/lib/proposalStatus";

type Row = {
  id: string;
  jobTitle: string;
  jobUrl: string | null;
  profileName: string;
  proposalType: ProposalType;
  matchScore: number | null;
  sentBy: string;
  sentAt: string;
  status: ProposalStatus;
  statusChangedAt: string;
};

type Counts = Record<ProposalStatus, number>;

const fieldClass =
  "border border-gray-300 rounded-lg px-3 py-2 text-sm text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500";

/** yyyy-mm-dd (local) -> ISO start of that local day, optionally shifted. */
function localDayIso(day: string, addDays = 0): string {
  const d = new Date(`${day}T00:00:00`);
  d.setDate(d.getDate() + addDays);
  return d.toISOString();
}

export default function CrmListPage() {
  const [status, setStatus] = useState<ProposalStatus | "">("");
  const [profile, setProfile] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState(""); // debounced search

  // Result of the last finished request, tagged with the query it was for, so
  // "loading" is simply "the current query hasn't come back yet".
  const [result, setResult] = useState<{
    key: string | null;
    rows: Row[];
    counts: Counts | null;
    error: string;
  }>({ key: null, rows: [], counts: null, error: "" });
  const [profiles, setProfiles] = useState<string[]>([]);

  useEffect(() => {
    fetch("/api/profile")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setProfiles(data.map((p: { name: string }) => p.name));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (profile) params.set("profile", profile);
  if (from) params.set("from", localDayIso(from));
  if (to) params.set("to", localDayIso(to, 1)); // inclusive end day
  if (query) params.set("q", query);
  const queryKey = params.toString();

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/proposals?${queryKey}`, { signal: controller.signal })
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || "Failed to load proposals");
        setResult({ key: queryKey, rows: data.items, counts: data.counts, error: "" });
      })
      .catch((e) => {
        if (e.name === "AbortError") return;
        setResult((prev) => ({
          ...prev,
          key: queryKey,
          error: e.message || "Failed to load proposals",
        }));
      });
    return () => controller.abort();
  }, [queryKey]);

  const { rows, counts, error } = result;
  const loading = result.key !== queryKey;

  const total = counts ? Object.values(counts).reduce((a, b) => a + b, 0) : 0;
  const hasFilters = Boolean(profile || from || to || search);

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <header className="bg-white border-b border-gray-200 px-4 md:px-6 py-4">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link href="/" className="text-sm font-medium text-gray-600 hover:text-blue-600">
              ← Proposal Bot
            </Link>
            <span className="text-gray-300">|</span>
            <h1 className="text-xl font-bold text-gray-800">Sent Proposals</h1>
          </div>
          <span className="text-sm text-gray-500">
            {total} proposal{total === 1 ? "" : "s"} tracked
          </span>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 md:px-6 py-6">
        {/* Status tabs */}
        <div className="flex flex-wrap gap-2 mb-4" role="tablist" aria-label="Filter by status">
          {(["", ...PROPOSAL_STATUSES] as const).map((s) => {
            const active = status === s;
            const count = s ? counts?.[s] ?? 0 : total;
            return (
              <button
                key={s || "all"}
                role="tab"
                aria-selected={active}
                onClick={() => setStatus(s)}
                className={`text-sm font-semibold px-3 py-1.5 rounded-full border transition-colors cursor-pointer ${
                  active
                    ? "bg-blue-600 border-blue-600 text-white"
                    : "bg-white border-gray-300 text-gray-700 hover:border-blue-500"
                }`}
              >
                {s ? STATUS_META[s].label : "All"}{" "}
                <span className={active ? "text-blue-100" : "text-gray-400"}>{count}</span>
              </button>
            );
          })}
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-end gap-3 mb-5 bg-white border border-gray-200 rounded-xl p-4">
          <label className="flex flex-col gap-1 text-xs font-bold uppercase tracking-wider text-gray-600 grow min-w-[180px]">
            Search job title
            <input
              className={fieldClass}
              value={search}
              placeholder="e.g. chatbot"
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-bold uppercase tracking-wider text-gray-600">
            Profile
            <select className={fieldClass} value={profile} onChange={(e) => setProfile(e.target.value)}>
              <option value="">All profiles</option>
              {profiles.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-bold uppercase tracking-wider text-gray-600">
            Sent from
            <input type="date" className={fieldClass} value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-bold uppercase tracking-wider text-gray-600">
            Sent to
            <input type="date" className={fieldClass} value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
          </label>
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setProfile("");
                setFrom("");
                setTo("");
                setSearch("");
              }}
              className="text-sm text-blue-700 hover:text-blue-900 font-semibold py-2 cursor-pointer"
            >
              Clear filters
            </button>
          )}
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg">
            {error}
          </div>
        )}

        <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs uppercase tracking-wider text-gray-500">
              <tr>
                <th className="px-4 py-3 font-bold">Job</th>
                <th className="px-4 py-3 font-bold">Profile</th>
                <th className="px-4 py-3 font-bold">Type</th>
                <th className="px-4 py-3 font-bold text-right">Score</th>
                <th className="px-4 py-3 font-bold">Sent</th>
                <th className="px-4 py-3 font-bold">Status</th>
              </tr>
            </thead>
            <tbody className={loading ? "opacity-60" : ""}>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-gray-100 hover:bg-blue-50/40">
                  <td className="px-4 py-3 max-w-[340px]">
                    <Link
                      href={`/crm/${r.id}`}
                      className="font-semibold text-blue-800 hover:text-blue-950 hover:underline line-clamp-2"
                    >
                      {r.jobTitle}
                    </Link>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">{r.profileName}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {r.proposalType === "MILESTONE" ? "Milestone" : "Project"}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{r.matchScore ?? "—"}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div>{formatDateTime(r.sentAt)}</div>
                    <div className="text-xs text-gray-500">by {r.sentBy}</div>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={r.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {!loading && rows.length === 0 && (
            <div className="text-center py-14 px-4">
              <p className="font-semibold text-gray-800 mb-1">
                {total === 0 && !hasFilters ? "No sent proposals yet" : "No proposals match these filters"}
              </p>
              <p className="text-sm text-gray-500">
                {total === 0 && !hasFilters
                  ? 'Generate a proposal, send it on Upwork, then click "Proposal Sent".'
                  : "Try another status or clear the filters."}
              </p>
            </div>
          )}
          {loading && rows.length === 0 && (
            <p className="text-center py-14 text-sm text-gray-500">Loading proposals…</p>
          )}
        </div>
      </main>
    </div>
  );
}
