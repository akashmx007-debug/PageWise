interface Props {
  total?: number | null; // pages in the document, when the API knows
  cited: number[];
  unused?: number[]; // read by the model but not cited
  current?: number;
  title?: string; // shown above the strip when there are several
}

/** The whole document as a row of pages, with the cited ones filled in. */
export default function PageStrip({ total, cited, unused = [], current, title }: Props) {
  // One page needs no map, and past 60 the ticks become too thin to read
  if (!total || total === 1 || total > 60) return null;

  const read = unused.filter((p) => !cited.includes(p));
  const label = [
    `${total} pages.`,
    cited.length > 0 && `Cited: ${cited.join(", ")}.`,
    read.length > 0 && `Read but not used: ${read.join(", ")}.`,
  ];

  return (
    <div className="space-y-1">
      {title && <p className="text-[13.5px] text-ink-3">{title}</p>}
      <div
        role="img"
        aria-label={label.filter(Boolean).join(" ")}
        className="flex items-start gap-[3px]"
      >
        {Array.from({ length: total }, (_, i) => i + 1).map((page) => {
          const isCited = cited.includes(page);
          const isRead = read.includes(page);
          return (
            <span
              key={page}
              className="flex max-w-6 min-w-0 flex-1 flex-col items-center gap-[3px]"
            >
              <span
                className={`h-4.5 w-full rounded-xs border ${
                  isCited
                    ? `bg-marker ${page === current ? "border-ink" : "border-marker"}`
                    : isRead
                      ? "border-[1.5px] border-dashed border-ink-3"
                      : "border-ghost bg-ghost"
                }`}
              />
              {(isCited || isRead) && (
                <span
                  className={`text-[13px]/4 ${isCited ? "font-bold" : "font-medium text-ink-3"}`}
                >
                  {page}
                </span>
              )}
            </span>
          );
        })}
      </div>
    </div>
  );
}
