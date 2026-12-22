"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PageBar } from "@/app/components/AppShell";
import { ErrorNote, formatDate, formatRef, StatusBadge } from "@/app/components/proposalParts";
import { IconSearch } from "@/app/components/icons";
import CustomProposalDialog from "@/app/components/CustomProposalDialog";
import {
  PROPOSAL_STATUSES,
  STATUS_META,
  type ProposalStatus,
  type ProposalType,
} from "@/app/lib/proposalStatus";

type Row = {
  id: string;
  refNumber: number;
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

/** yyyy-mm-dd (local) -> ISO start of that local day, optionally shifted. */
function localDayIso(day: string, addDays = 0): string {
  const d = new Date(`${day}T00:00:00`);
  d.setDate(d.getDate() + addDays);
  return d.toISOString();
}

export default function SentBidsPage() {
  const router = useRouter();
  const [status, setStatus] = useState<ProposalStatus | "">("");
  const [profile, setProfile] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState(""); // debounced search
  const [adding, setAdding] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0); // bumped after a record is added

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
        if (!r.ok) throw new Error(data.error || "Could not load sent bids.");
        setResult({ key: queryKey, rows: data.items, counts: data.counts, error: "" });
      })
      .catch((e) => {
        if (e.name === "AbortError") return;
        setResult((prev) => ({ ...prev, key: queryKey, error: e.message || "Could not load sent bids." }));
      });
    return () => controller.abort();
  }, [queryKey, refreshKey]);

  const { rows, counts, error } = result;
  const loading = result.key !== queryKey;
  const total = counts ? Object.values(counts).reduce((a, b) => a + b, 0) : 0;
  const hasFilters = Boolean(profile || from || to || search);

  return (
    <>
      <PageBar title="Sent bids">
        <button type="button" onClick={() => setAdding(true)} className="btn-primary">
          Add Custom Proposal
        </button>
      </PageBar>

      <div className="mx-auto flex max-w-[1320px] flex-col gap-5 px-4 py-6 sm:px-8">
        <div role="tablist" aria-label="Filter by status" className="flex gap-1 border-b border-rule">
          {(["", ...PROPOSAL_STATUSES] as const).map((s) => {
            const on = status === s;
            const count = s ? counts?.[s] ?? 0 : total;
            return (
              <button
                key={s || "all"}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setStatus(s)}
                className={`-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-semibold transition-colors ${
                  on ? "border-form text-form" : "border-transparent text-ink-2 hover:text-ink"
                }`}
              >
                {s ? STATUS_META[s].label : "All"}
                <span className="font-mono text-xs tabular text-ink-3">{count}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <label className="relative min-w-[220px] flex-1">
            <span className="field-label">Search</span>
            <IconSearch size={16} className="pointer-events-none absolute bottom-3 left-3 text-ink-3" />
            <input
              className="field pl-9"
              value={search}
              placeholder="Job title or BID-0042"
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <label>
            <span className="field-label">Profile</span>
            <select className="field pr-8" value={profile} onChange={(e) => setProfile(e.target.value)}>
              <option value="">All profiles</option>
              {profiles.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="field-label">Sent from</span>
            <input type="date" className="field" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label>
            <span className="field-label">to</span>
            <input type="date" className="field" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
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
              className="btn-quiet mb-0.5 text-form"
            >
              Clear filters
            </button>
          )}
        </div>

        {error && <ErrorNote>{error}</ErrorNote>}

        <div className="panel overflow-x-auto">
          <table className="w-full min-w-[860px] text-sm">
            <thead>
              <tr className="border-b border-rule text-left text-xs font-semibold text-ink-3">
                <th scope="col" className="px-4 py-3 font-semibold">Bid</th>
                <th scope="col" className="px-4 py-3 font-semibold">Job</th>
                <th scope="col" className="px-4 py-3 font-semibold">Profile</th>
                <th scope="col" className="px-4 py-3 font-semibold">Format</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Score</th>
                <th scope="col" className="px-4 py-3 font-semibold">Sent</th>
                <th scope="col" className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className={loading && rows.length ? "opacity-55 transition-opacity" : ""}>
              {rows.map((r) => (
                <tr
                  key={r.id}
                  onClick={() => router.push(`/crm/${r.id}`)}
                  className="cursor-pointer border-b border-rule-soft last:border-0 hover:bg-paper"
                >
                  <td className="whitespace-nowrap px-4 py-3">
                    <Link
                      href={`/crm/${r.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="font-mono text-[13px] font-bold text-form hover:underline"
                    >
                      {formatRef(r.refNumber)}
                    </Link>
                  </td>
                  <td className="max-w-[380px] px-4 py-3">
                    <span className="line-clamp-2 font-semibold text-ink">{r.jobTitle}</span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-ink-2">{r.profileName}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-ink-2">
                    {r.proposalType === "MILESTONE" ? "Milestone" : "Project"}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular text-ink">{r.matchScore ?? "–"}</td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <div className="text-ink">{formatDate(r.sentAt)}</div>
                    <div className="text-xs text-ink-3">{r.sentBy}</div>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={r.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {!loading && rows.length === 0 && !error && (
            <div className="px-6 py-16 text-center">
              <p className="text-base font-bold text-ink">
                {total === 0 && !hasFilters ? "No bids filed yet" : "No bids match these filters"}
              </p>
              <p className="mx-auto mt-1 max-w-sm text-sm text-ink-2">
                {total === 0 && !hasFilters
                  ? "After you send a proposal on Upwork, press “Proposal sent” on the results screen to file it here."
                  : "Try another status, or clear the filters."}
              </p>
              {total === 0 && !hasFilters && (
                <Link href="/" className="btn-primary mt-5">
                  Analyze a job
                </Link>
              )}
            </div>
          )}
          {loading && rows.length === 0 && (
            <p className="px-6 py-16 text-center text-sm text-ink-3" role="status">
              Loading bids…
            </p>
          )}
        </div>
      </div>

      {adding && (
        <CustomProposalDialog
          onClose={() => setAdding(false)}
          onSaved={() => {
            setAdding(false);
            setRefreshKey((k) => k + 1);
          }}
        />
      )}
    </>
  );
}
