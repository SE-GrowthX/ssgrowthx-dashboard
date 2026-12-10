"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PageBar } from "@/app/components/AppShell";
import { ErrorNote } from "@/app/components/proposalParts";
import {
  IconArrowLeft,
  IconEdit,
  IconExternal,
  IconGithub,
  IconGlobe,
  IconPlus,
  IconTrash,
} from "@/app/components/icons";
import { initials } from "@/app/lib/initials";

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
  portfolios: PortfolioItem[];
}

const displayUrl = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

// ---------------------------------------------------------------------------
// Edit profile (inline, replaces the summary while open)
// ---------------------------------------------------------------------------

function EditProfileForm({
  profile,
  onSaved,
  onCancel,
}: {
  profile: Profile;
  onSaved: (p: Profile) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState({
    name: profile.name,
    title: profile.title,
    hourlyRate: String(profile.hourlyRate),
    description: profile.description,
    githubUrl: profile.githubUrl ?? "",
    portfolioUrl: profile.portfolioUrl ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/profile/${profile.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(),
          title: form.title.trim(),
          description: form.description.trim(),
          hourlyRate: parseFloat(form.hourlyRate),
          githubUrl: form.githubUrl.trim() || null,
          portfolioUrl: form.portfolioUrl.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save the profile.");
      onSaved(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="panel animate-sheet-in shadow-sheet">
      <div className="border-b border-rule-soft px-5 py-4 sm:px-6">
        <h2 className="text-base font-bold text-ink">Edit profile</h2>
      </div>
      <div className="grid gap-5 px-5 py-5 sm:grid-cols-2 sm:px-6">
        <label>
          <span className="field-label">Full name</span>
          <input className="field" required value={form.name} onChange={set("name")} />
        </label>
        <label>
          <span className="field-label">Professional title</span>
          <input className="field" required value={form.title} onChange={set("title")} />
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
          />
        </label>
        <div className="hidden sm:block" />
        <label className="sm:col-span-2">
          <span className="field-label">Bio</span>
          <textarea className="field min-h-36 leading-relaxed" required value={form.description} onChange={set("description")} />
        </label>
        <label>
          <span className="field-label">GitHub URL</span>
          <input className="field" inputMode="url" value={form.githubUrl} onChange={set("githubUrl")} placeholder="github.com/username" />
        </label>
        <label>
          <span className="field-label">Portfolio URL</span>
          <input className="field" inputMode="url" value={form.portfolioUrl} onChange={set("portfolioUrl")} placeholder="yourportfolio.com" />
        </label>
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
          {saving ? "Saving…" : "Save changes"}
        </button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------

function AddProjectForm({
  profileId,
  onAdded,
  onCancel,
}: {
  profileId: string;
  onAdded: (p: PortfolioItem) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState({ title: "", description: "", url: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/portfolio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profileId,
          title: form.title.trim(),
          description: form.description.trim(),
          url: form.url.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not add the project.");
      onAdded(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add the project.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="animate-sheet-in border-b border-rule-soft bg-paper px-5 py-5 sm:px-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <label>
          <span className="field-label">Project title</span>
          <input className="field" required autoFocus value={form.title} onChange={set("title")} placeholder="AI-powered SaaS tool" />
        </label>
        <label>
          <span className="field-label">Link</span>
          <input className="field" type="url" required value={form.url} onChange={set("url")} placeholder="https://…" />
        </label>
        <label className="sm:col-span-2">
          <span className="field-label">What was built</span>
          <textarea
            className="field min-h-20 leading-relaxed"
            required
            value={form.description}
            onChange={set("description")}
            placeholder="What it does, the stack, and one result worth quoting."
          />
        </label>
      </div>
      {error && (
        <div className="mt-4">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="btn-secondary">
          Cancel
        </button>
        <button type="submit" disabled={saving} className="btn-primary">
          {saving ? "Adding…" : "Add project"}
        </button>
      </div>
    </form>
  );
}

function ProjectRow({ item, onDeleted }: { item: PortfolioItem; onDeleted: (id: string) => void }) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  const remove = async () => {
    setDeleting(true);
    setError("");
    try {
      const res = await fetch(`/api/portfolio/${item.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Could not delete the project.");
      onDeleted(item.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete the project.");
      setDeleting(false);
    }
  };

  return (
    <li className="px-5 py-4 sm:px-6">
      <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1">
          <h3 className="text-[15px] font-bold text-ink">{item.title}</h3>
          <p className="mt-1 max-w-[72ch] text-sm leading-relaxed text-ink-2">{item.description}</p>
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex max-w-full items-center gap-1 text-sm font-semibold text-form hover:underline"
          >
            <span className="truncate">{displayUrl(item.url)}</span>
            <IconExternal size={14} className="shrink-0" />
          </a>
        </div>
        {confirming ? (
          <div className="flex items-center gap-2">
            <span className="text-sm text-ink-2">Delete this project?</span>
            <button type="button" onClick={remove} disabled={deleting} className="btn-danger btn-sm">
              {deleting ? "Deleting…" : "Delete"}
            </button>
            <button type="button" onClick={() => setConfirming(false)} className="btn-secondary btn-sm">
              Keep
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="btn-quiet btn-sm text-ink-3 hover:text-oxide"
            aria-label={`Delete ${item.title}`}
          >
            <IconTrash size={16} />
          </button>
        )}
      </div>
      {error && (
        <div className="mt-3">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}
    </li>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function ProfileDetailClient({ id }: { id: string }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    fetch(`/api/profile/${encodeURIComponent(id)}`)
      .then(async (r) => {
        if (!r.ok) throw new Error(r.status === 404 ? "This profile doesn’t exist or was removed." : "Could not load the profile.");
        setProfile(await r.json());
      })
      .catch((e) => setError(e.message || "Could not load the profile."));
  }, [id]);

  const back = (
    <Link href="/profiles" className="btn-quiet -ml-2" aria-label="All profiles">
      <IconArrowLeft size={18} />
      <span className="hidden sm:inline">Profiles</span>
    </Link>
  );

  if (error) {
    return (
      <>
        <PageBar title="Profile not found" leading={back} />
        <div className="mx-auto max-w-xl px-4 py-12 sm:px-8">
          <ErrorNote>{error}</ErrorNote>
        </div>
      </>
    );
  }

  if (!profile) {
    return (
      <>
        <PageBar title="Loading profile…" leading={back} />
        <div className="mx-auto grid max-w-5xl gap-6 px-4 py-6 sm:px-8" aria-hidden="true">
          <div className="h-48 animate-pulse rounded-lg bg-rule-soft" />
          <div className="h-64 animate-pulse rounded-lg bg-rule-soft" />
        </div>
      </>
    );
  }

  const projects = profile.portfolios ?? [];

  return (
    <>
      <PageBar title={profile.name} leading={back}>
        {!editing && (
          <button type="button" onClick={() => setEditing(true)} className="btn-secondary">
            <IconEdit size={16} /> Edit profile
          </button>
        )}
        <Link
          href="/"
          className="btn-primary"
          onClick={() => {
            try {
              localStorage.setItem("proposal-bot:last-profile", profile.name);
            } catch {}
          }}
        >
          Analyze a job as {profile.name.split(" ")[0]}
        </Link>
      </PageBar>

      <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-6 sm:px-8">
        {editing ? (
          <EditProfileForm
            profile={profile}
            onCancel={() => setEditing(false)}
            onSaved={(p) => {
              setProfile((prev) => (prev ? { ...prev, ...p, portfolios: p.portfolios ?? prev.portfolios } : p));
              setEditing(false);
            }}
          />
        ) : (
          <section className="panel p-5 sm:p-6" aria-label="Profile summary">
            <div className="flex flex-wrap items-start gap-5">
              <span
                className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-form text-xl font-bold text-white"
                aria-hidden="true"
              >
                {initials(profile.name)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-lg font-bold text-ink">{profile.title}</p>
                <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                  <span className="font-mono font-bold tabular text-ink">${profile.hourlyRate}/hr</span>
                  {profile.githubUrl && (
                    <a
                      href={profile.githubUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 font-semibold text-form hover:underline"
                    >
                      <IconGithub size={16} /> {displayUrl(profile.githubUrl)}
                    </a>
                  )}
                  {profile.portfolioUrl && (
                    <a
                      href={profile.portfolioUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 font-semibold text-form hover:underline"
                    >
                      <IconGlobe size={16} /> {displayUrl(profile.portfolioUrl)}
                    </a>
                  )}
                  {!profile.githubUrl && !profile.portfolioUrl && (
                    <button type="button" onClick={() => setEditing(true)} className="font-semibold text-form hover:underline">
                      Add GitHub or portfolio link
                    </button>
                  )}
                </div>
              </div>
            </div>
            <div className="mt-6 border-t border-rule-soft pt-5">
              <h2 className="mb-2 text-sm font-bold text-ink">Bio</h2>
              <p className="max-w-[72ch] whitespace-pre-line text-[15px] leading-relaxed text-ink-2">{profile.description}</p>
            </div>
          </section>
        )}

        <section className="panel" aria-labelledby="projects-h">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule-soft px-5 py-4 sm:px-6">
            <div>
              <h2 id="projects-h" className="text-base font-bold text-ink">
                Projects <span className="font-mono text-sm font-medium tabular text-ink-3">{projects.length}</span>
              </h2>
              <p className="mt-0.5 text-sm text-ink-3">The writer picks the most relevant one for each proposal.</p>
            </div>
            {!adding && (
              <button type="button" onClick={() => setAdding(true)} className="btn-secondary">
                <IconPlus size={16} /> Add project
              </button>
            )}
          </div>

          {adding && (
            <AddProjectForm
              profileId={profile.id}
              onCancel={() => setAdding(false)}
              onAdded={(item) => {
                setProfile((prev) => (prev ? { ...prev, portfolios: [item, ...prev.portfolios] } : prev));
                setAdding(false);
              }}
            />
          )}

          {projects.length === 0 && !adding ? (
            <div className="px-6 py-12 text-center">
              <p className="font-bold text-ink">No projects yet</p>
              <p className="mx-auto mt-1 max-w-sm text-sm text-ink-2">
                Without real projects the proposal has nothing to point to. Add the work you&apos;re proudest of.
              </p>
              <button type="button" onClick={() => setAdding(true)} className="btn-primary mt-5">
                <IconPlus size={16} /> Add the first project
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-rule-soft">
              {projects.map((item) => (
                <ProjectRow
                  key={item.id}
                  item={item}
                  onDeleted={(pid) =>
                    setProfile((prev) => (prev ? { ...prev, portfolios: prev.portfolios.filter((x) => x.id !== pid) } : prev))
                  }
                />
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
