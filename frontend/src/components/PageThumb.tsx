/** A tiny sheet of paper that stands for one document. */
export default function PageThumb({
  marked = false,
  large = false,
}: {
  marked?: boolean;
  large?: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 flex-col gap-[3px] rounded-xs border bg-sheet px-[5px] py-1.5 ${
        large ? "h-10.5 w-8" : "h-9 w-7"
      } ${marked ? "border-ink" : "border-line-strong"}`}
    >
      <span className="h-0.5 w-3/5 rounded-full bg-ink-3" />
      <span className="h-0.5 bg-ghost" />
      <span className={marked ? "h-[5px] rounded-[1px] bg-marker" : "h-0.5 bg-ghost"} />
      <span className="h-0.5 w-4/5 bg-ghost" />
    </span>
  );
}
