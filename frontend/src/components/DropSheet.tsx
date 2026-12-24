import type { ReactNode } from "react";

/** Paper sheets that mark where PDFs can be dropped. Drops are accepted anywhere on the page. */
export default function DropSheet({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`relative ${className}`}>
      <div
        aria-hidden="true"
        className="absolute inset-0 rotate-[-4.5deg] rounded-[3px] border border-line bg-sheet shadow-sheet"
      />
      <div className="relative flex h-full flex-col items-center justify-center gap-3 rounded-[3px] border-2 border-dashed border-ink-3 bg-sheet p-5 text-center shadow-sheet">
        {children}
      </div>
    </div>
  );
}
