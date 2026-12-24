import { useEffect, useMemo, useRef } from "react";
import { closestLines, toBlocks, type Block } from "../lib/passage";
import type { DocumentInfo, Source, Turn } from "../types";
import { IconButton } from "./Button";
import PageStrip from "./PageStrip";

function Heading({ page, detail }: { page: string; detail: string }) {
  return (
    <h2 className="flex min-w-0 flex-1 items-baseline gap-2">
      <span className="text-lg font-bold tracking-[-0.01em] whitespace-nowrap">{page}</span>
      <span className="truncate text-[14.5px] text-ink-3">{detail}</span>
    </h2>
  );
}

function BlockText({ block, index, hits }: { block: Block; index: number; hits: Set<string> }) {
  const parts = block.parts.map((part, i) => {
    const gap = i === 0 ? null : block.kind === "lines" ? <br /> : " ";
    return (
      <span key={i}>
        {gap}
        {hits.has(`${index}.${i}`) ? (
          <mark className="marked bg-hit text-on-hit">{part}</mark>
        ) : (
          part
        )}
      </span>
    );
  });
  if (block.kind === "heading")
    return <h3 className="mt-2.5 leading-[1.4] font-semibold first:mt-0">{parts}</h3>;
  if (block.kind === "bullet")
    return (
      <p className="flex gap-2.5">
        <span aria-hidden="true">•</span>
        <span className="min-w-0">{parts}</span>
      </p>
    );
  return <p>{parts}</p>;
}

interface Props {
  turn: Turn;
  index: number; // position in the answer's citations, then in its unused pages
  documents: DocumentInfo[];
  onStep: (index: number) => void;
  onClose: () => void;
}

/** The cited page, with the lines closest to the claim highlighted and in view. */
export default function Reader({ turn, index, documents, onStep, onClose }: Props) {
  const { citations = [], unused = [], inline = true } = turn.answer ?? {};
  const isCited = index < citations.length;
  const source = isCited ? citations[index].source : unused[index - citations.length];
  const claim = isCited ? citations[index].claim : "";
  const total = documents.find((d) => d.name === source.file)?.pages;

  const blocks = useMemo(() => toBlocks(source.text), [source.text]);
  const hits = useMemo(() => closestLines(claim, blocks), [claim, blocks]);

  const page = useRef<HTMLElement>(null);
  const shownBlocks = useRef<Block[] | null>(null);
  useEffect(() => {
    const box = page.current;
    if (!box) return;
    const hit = box.querySelector("mark");
    const top = hit
      ? hit.getBoundingClientRect().top -
        box.getBoundingClientRect().top +
        box.scrollTop -
        box.clientHeight / 4
      : 0;
    // Glide between lines of one page, but open a different page straight at its lines
    const glide =
      shownBlocks.current === blocks &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.scrollTo({ top, behavior: glide ? "smooth" : "instant" });
    shownBlocks.current = blocks;
  }, [blocks, hits]);

  const inFile = (list: Source[]) => list.filter((s) => s.file === source.file).map((s) => s.page);
  const cited = citations.map((c) => c.source);
  const last = citations.length - 1;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex min-h-9 items-center gap-2">
        <Heading
          page={`Page ${source.page}`}
          detail={total ? `of ${total}, ${source.file}` : source.file}
        />
        {citations.length > 1 && (
          <div className="flex shrink-0 items-center rounded-lg border border-line-strong bg-panel">
            <IconButton
              icon="previous"
              label="Previous citation"
              className="h-8.5 w-8"
              onClick={() => onStep(index <= 0 || !isCited ? last : index - 1)}
            />
            <span className="min-w-14.5 text-center text-sm font-semibold tabular-nums">
              {isCited ? `${index + 1} of ${citations.length}` : "Not cited"}
            </span>
            <IconButton
              icon="next"
              label="Next citation"
              className="h-8.5 w-8"
              onClick={() => onStep(index >= last ? 0 : index + 1)}
            />
          </div>
        )}
        <IconButton icon="close" label="Close page" onClick={onClose} />
      </div>

      <PageStrip
        total={total}
        cited={inline ? inFile(cited) : []}
        unused={inFile(inline ? unused : cited)}
        current={source.page}
      />

      <article
        ref={page}
        tabIndex={0}
        aria-label={`Text from page ${source.page} of ${source.file}`}
        className="relative min-h-0 flex-1 space-y-3 overflow-y-auto rounded-[3px] bg-sheet px-6 py-7 font-serif text-[16.5px]/[1.62] break-words shadow-sheet sm:px-9.5 sm:py-8.5"
      >
        {blocks.map((block, i) => (
          <BlockText key={i} block={block} index={i} hits={hits} />
        ))}
        <p className="pt-3 text-center text-[14.5px] text-ink-3">{source.page}</p>
      </article>

      <p className="text-center text-[13.5px] text-ink-3">
        {hits.size > 0
          ? "Highlighted lines are the closest match to the claim."
          : isCited
            ? "No line on this page matches the claim closely, so nothing is highlighted."
            : "The model read this page but did not cite it."}
      </p>
    </div>
  );
}

/** Grey lines standing in for paragraphs. Each number is the width of one line, in percent. */
function GhostText({ paragraphs }: { paragraphs: number[][] }) {
  return paragraphs.map((lines, i) => (
    <div key={i} className="space-y-4.25">
      {lines.map((width, j) => (
        <span key={j} className="block h-1.75 rounded-xs bg-ghost" style={{ width: `${width}%` }} />
      ))}
    </div>
  ));
}

/** What the reader shows until there is something to cite. */
export function ReaderPlaceholder({
  scope,
  documents,
}: {
  scope: string;
  documents: DocumentInfo[];
}) {
  const pages = documents.find((d) => d.name === scope)?.pages;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex min-h-9 items-center">
        <Heading page="Cited page" detail={scope || "All documents"} />
      </div>
      <div aria-hidden="true">
        <PageStrip total={pages} cited={[]} />
      </div>
      <div className="min-h-0 flex-1 space-y-7 overflow-hidden rounded-[3px] bg-sheet px-11 py-11 shadow-sheet">
        <GhostText paragraphs={[[44, 100, 94, 98, 62], [100]]} />
        <p className="-mx-2.5 rounded-xs bg-hit px-4.5 py-3.75 font-serif text-[19px]/[1.45] text-on-hit">
          Ask something, and the page behind the answer opens here with the lines marked.
        </p>
        <GhostText
          paragraphs={[
            [97, 100, 73],
            [100, 96, 100, 91, 100, 54],
            [100, 95, 99, 40],
            [100, 93, 98, 100, 67],
          ]}
        />
      </div>
    </div>
  );
}
