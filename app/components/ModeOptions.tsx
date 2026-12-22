import { IconMilestones, IconSend } from "@/app/components/icons";

export function ModeOptions({
  onProject,
  onMilestone,
  autoFocus = false,
}: {
  onProject: () => void;
  onMilestone: () => void;
  autoFocus?: boolean;
}) {
  const option =
    "group flex w-full items-start gap-4 rounded-lg border border-rule-strong bg-sheet p-4 text-left transition-colors hover:border-form hover:bg-form-tint";
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <button type="button" autoFocus={autoFocus} onClick={onProject} className={option}>
        <IconSend size={22} className="mt-0.5 shrink-0 text-form" />
        <span>
          <span className="block text-[15px] font-bold text-ink">By project</span>
          <span className="mt-1 block text-sm leading-snug text-ink-2">
            One fixed price. The cover letter is ready now.
          </span>
        </span>
      </button>
      <button type="button" onClick={onMilestone} className={option}>
        <IconMilestones size={22} className="mt-0.5 shrink-0 text-form" />
        <span>
          <span className="block text-[15px] font-bold text-ink">By milestone</span>
          <span className="mt-1 block text-sm leading-snug text-ink-2">
            Split scope and price into milestones; the letter references the plan.
          </span>
        </span>
      </button>
    </div>
  );
}
