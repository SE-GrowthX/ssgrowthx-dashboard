import Link from "next/link";
import { IconCheck } from "@/app/components/icons";

export type ProfileOption = { id: string; name: string; title: string; hourlyRate: number };

export function ProfilePicker({
  profiles,
  value,
  onChange,
  disabled,
}: {
  profiles: ProfileOption[] | null;
  value: string;
  onChange: (name: string) => void;
  disabled: boolean;
}) {
  if (profiles === null) {
    return <div className="h-40 animate-pulse rounded-lg bg-rule-soft" aria-label="Loading profiles" />;
  }
  if (profiles.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-rule-strong p-5 text-sm text-ink-2">
        No profiles yet. Proposals are written from a profile&apos;s bio and portfolio.{" "}
        <Link href="/profiles" className="font-semibold text-form underline">
          Add a profile
        </Link>
      </div>
    );
  }
  return (
    <fieldset disabled={disabled} className="flex flex-col gap-2">
      <legend className="field-label">Apply as</legend>
      {profiles.map((p) => {
        const on = p.name === value;
        return (
          <label
            key={p.id}
            className={`flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 transition-colors ${
              on ? "border-form bg-form-tint" : "border-rule bg-sheet hover:border-rule-strong"
            }`}
          >
            <input
              type="radio"
              name="profile"
              value={p.name}
              checked={on}
              onChange={() => onChange(p.name)}
              className="sr-only"
            />
            <span
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                on ? "border-form bg-form text-white" : "border-rule-strong"
              }`}
              aria-hidden="true"
            >
              {on && <IconCheck size={12} strokeWidth={3} />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-bold text-ink">{p.name}</span>
              <span className="block truncate text-sm text-ink-2">{p.title}</span>
            </span>
            <span className="font-mono text-sm tabular text-ink-2">${p.hourlyRate}/hr</span>
          </label>
        );
      })}
    </fieldset>
  );
}
