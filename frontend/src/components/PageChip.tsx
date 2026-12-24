interface Props {
  label: string; // "p. 11"
  title?: string;
  active?: boolean;
  id?: string;
  onClick: () => void;
}

/** A page link inside an answer. */
export default function PageChip({ label, title, active = false, id, onClick }: Props) {
  return (
    <button
      type="button"
      id={id}
      title={title}
      aria-pressed={active}
      aria-label={`${label}, show the page`}
      onClick={onClick}
      className={`inline-block rounded-[3px] px-1.5 align-[1px] text-[13px]/5 font-semibold whitespace-nowrap transition-colors pointer-coarse:px-2.5 pointer-coarse:align-baseline pointer-coarse:text-sm/6.5 ${
        active
          ? "bg-action text-on-action"
          : "bg-marker text-on-marker hover:ring-[1.5px] hover:ring-ink"
      }`}
    >
      {label}
    </button>
  );
}
