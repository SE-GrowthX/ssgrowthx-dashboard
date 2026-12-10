"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PageBar } from "@/app/components/AppShell";
import { ErrorNote } from "@/app/components/proposalParts";
import { IconArrowRight, IconGithub, IconGlobe, IconPlus } from "@/app/components/icons";
import { initials } from "@/app/lib/initials";

interface Profile {
  id: string;
  name: string;
  title: string;
  description: string;
  hourlyRate: number;
  githubUrl?: string | null;
  portfolioUrl?: string | null;
  portfolios?: { id: string }[];
}

const EMPTY = {
  name: "",
  title: "",
  hourlyRate: "",
  description: "",
  githubUrl: "",
  portfolioUrl: "",
  projectTitle: "",
  projectDescription: "",
  projectUrl: "",
};

function NewProfileForm({ onCreated, onCancel }: { onCreated: (p: Profile) => void; onCancel: () => void }) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const set = (key: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload: Record<string, unknown> = {
        name: form.name.trim(),
        title: form.title.trim(),
        description: form.description.trim(),
        hourlyRate: parseFloat(form.hourlyRate),
        githubUrl: form.githubUrl.trim() || null,
        portfolioUrl: form.portfolioUrl.trim() || null,
      };
      if (form.projectTitle.trim() && form.projectUrl.trim()) {
        payload.portfolios = [
          {
            title: form.projectTitle.trim(),
            description: form.projectDescription.trim(),
            url: form.projectUrl.trim(),
          },
        ];
      }
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create the profile.");
      onCreated(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="panel animate-sheet-in shadow-sheet">
      <div className="border-b border-rule-soft px-5 py-4 sm:px-6">
        <h2 className="text-base font-bold text-ink">New profile</h2>
        <p className="mt-0.5 text-sm text-ink-3">Proposals quote this bio and these projects, so keep them true.</p>
      </div>
      <div className="grid gap-5 px-5 py-5 sm:grid-cols-2 sm:px-6">
        <label>
          <span className="field-label">Full name</span>
          <input className="field" required value={form.name} onChange={set("name")} placeholder="Md Shale Newaj" />
        </label>
        <label>
          <span className="field-label">Professional title</span>
          <input className="field" required value={form.title} onChange={set("title")} placeholder="Senior Full Stack Engineer" />
        </label>
        <label>
          <span className="field-label">Hourly rate (USD)</span>
          <input
            className="field font-mono tabular"
            type="number"
            min="0"
            step="0.01"
            required
            value={form.hourlyRate}
            onChange={set("hourlyRate")}
            placeholder="40"
          />
        </label>
        <div className="hidden sm:block" />
        <label className="sm:col-span-2">
          <span className="field-label">Bio</span>
          <textarea
            className="field min-h-28 leading-relaxed"
            required
            value={form.description}
            onChange={set("description")}
            placeholder="Skills, years of experience, industries, the stack you know best."
          />
        </label>
        <label>
          <span className="field-label">GitHub URL</span>
          <input className="field" inputMode="url" value={form.githubUrl} onChange={set("githubUrl")} placeholder="github.com/username" />
        </label>
        <label>
          <span className="field-label">Portfolio URL</span>
          <input className="field" inputMode="url" value={form.portfolioUrl} onChange={set("portfolioUrl")} placeholder="yourportfolio.com" />
        </label>

        <details className="rounded-md border border-rule-soft bg-paper px-4 py-3 sm:col-span-2">
          <summary className="cursor-pointer text-sm font-semibold text-ink">Add a first project (optional)</summary>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label>
              <span className="field-label">Project title</span>
              <input className="field" value={form.projectTitle} onChange={set("projectTitle")} placeholder="E-commerce platform" />
            </label>
            <label>
              <span className="field-label">Project link</span>
              <input className="field" inputMode="url" value={form.projectUrl} onChange={set("projectUrl")} placeholder="https://…" />
            </label>
            <label className="sm:col-span-2">
              <span className="field-label">What was built</span>
              <input
                className="field"
                value={form.projectDescription}
                onChange={set("projectDescription")}
                placeholder="Next.js storefront with Stripe and PostgreSQL"
              />
            </label>
          </div>
        </details>

        {error && (
          <div className="sm:col-span-2">
            <ErrorNote>{error}</ErrorNote>
          </div>
        )}
      </div>
      <div className="flex justify-end gap-2 border-t border-rule-soft px-5 py-4 sm:px-6">
        <button type="button" onClick={onCancel} className="btn-secondary">
          Cancel
        </button>
        <button type="submit" disabled={saving} className="btn-primary">
          {saving ? "Creating…" : "Create profile"}
        </button>
      </div>
    </form>
  );
}

export default function ProfilesPage() {
  const [profiles, setProfiles] = useState<Profile[] | null>(null);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    fetch("/api/profile")
      .then(async (r) => {
        if (!r.ok) throw new Error("Could not load profiles.");
        const data = await r.json();
        setProfiles(Array.isArray(data) ? data : []);
      })
      .catch((e) => {
        setError(e.message);
        setProfiles([]);
      });
  }, []);

  return (
    <>
      <PageBar title="Profiles">
        {!creating && (
          <button type="button" onClick={() => setCreating(true)} className="btn-primary">
            <IconPlus size={16} /> New profile
          </button>
        )}
      </PageBar>

      <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-6 sm:px-8">
        {creating && (
          <NewProfileForm
            onCancel={() => setCreating(false)}
            onCreated={(p) => {
              setProfiles((prev) => [p, ...(prev ?? [])]);
              setCreating(false);
            }}
          />
        )}

        {error && <ErrorNote>{error}</ErrorNote>}

        {profiles === null ? (
          <div className="h-48 animate-pulse rounded-lg bg-rule-soft" aria-label="Loading profiles" />
        ) : profiles.length === 0 ? (
          !creating && (
            <div className="panel px-6 py-14 text-center">
              <p className="text-base font-bold text-ink">No profiles yet</p>
              <p className="mx-auto mt-1 max-w-sm text-sm text-ink-2">
                Each profile is a freelancer you bid as: their bio, rate and real projects.
              </p>
              <button type="button" onClick={() => setCreating(true)} className="btn-primary mt-5">
                <IconPlus size={16} /> Create the first profile
              </button>
            </div>
          )
        ) : (
          <ul className="panel divide-y divide-rule-soft">
            {profiles.map((p) => {
              const projects = p.portfolios?.length ?? 0;
              return (
                <li key={p.id} className="relative flex items-center gap-4 px-5 py-4 hover:bg-paper">
                  <span
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-form-tint text-sm font-bold text-form"
                    aria-hidden="true"
                  >
                    {initials(p.name)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/profiles/${p.id}`}
                      className="block truncate text-[15px] font-bold text-ink after:absolute after:inset-0 hover:text-form"
                    >
                      {p.name}
                    </Link>
                    <p className="truncate text-sm text-ink-2">{p.title}</p>
                  </div>
                  <div className="hidden items-center gap-1.5 text-ink-3 sm:flex">
                    {p.githubUrl && <IconGithub size={16} />}
                    {p.portfolioUrl && <IconGlobe size={16} />}
                  </div>
                  <span className="hidden w-24 text-right text-sm text-ink-2 sm:block">
                    {projects} project{projects === 1 ? "" : "s"}
                  </span>
                  <span className="w-20 text-right font-mono text-sm tabular text-ink">${p.hourlyRate}/hr</span>
                  <IconArrowRight size={16} className="text-ink-3" />
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}
