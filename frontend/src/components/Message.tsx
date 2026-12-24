import { useCallback, useEffect, useState } from "react";
import { copyText, describePages, shortName } from "../lib/citations";
import type { DocumentInfo, Turn } from "../types";
import Answer from "./Answer";
import { Button } from "./Button";
import Icon from "./Icon";
import PageChip from "./PageChip";
import PageStrip from "./PageStrip";
import Spinner from "./Spinner";

function Pending({ scope, onStop }: { scope: string; onStop: () => void }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setSlow(true), 12_000);
    return () => clearTimeout(id);
  }, []);

  return (
    <div className="space-y-4.5">
      <div className="flex items-center gap-3 text-ink-2">
        <Spinner />
        <p className="flex-1">
          Looking through {scope || "all documents"}
          {slow && ". Still working, long answers take a little more time"}
        </p>
        <Button icon="stop" onClick={onStop} className="h-9 pl-3 text-[14.5px] text-ink">
          Stop
        </Button>
      </div>
      <div aria-hidden="true" className="animate-pulse space-y-3.5">
        {["w-[96%]", "w-full", "w-[58%]", "w-[90%]"].map((w) => (
          <span key={w} className={`block h-3 rounded-xs bg-ghost ${w}`} />
        ))}
      </div>
    </div>
  );
}

function CopyButton({ text }: { text: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed"); // the browser can refuse, for example without focus
    }
    setTimeout(() => setState("idle"), 1800);
  };

  return (
    <button
      type="button"
      onClick={copy}
      className="flex items-center gap-1.5 rounded-sm py-0.5 font-semibold text-ink hover:underline hover:underline-offset-3 pointer-coarse:py-2"
    >
      <Icon name={state === "copied" ? "check" : "copy"} size={16} />
      {state === "copied"
        ? "Copied"
        : state === "failed"
          ? "Couldn’t copy"
          : "Copy with page numbers"}
    </button>
  );
}

interface Props {
  turn: Turn;
  documents: DocumentInfo[];
  active: number | null; // the citation open in the reader, if it belongs to this turn
  showScope: boolean; // say which document was asked, when the conversation covers several
  busy: boolean;
  onOpen: (turnId: string, index: number) => void;
  onRetry: (turn: Turn, scope?: string) => void;
  onReword: (question: string) => void;
  onStop: () => void;
}

/** One question and its answer, laid out like an entry in a notebook. */
export default function Message({
  turn,
  documents,
  active,
  showScope,
  busy,
  onOpen,
  onRetry,
  onReword,
  onStop,
}: Props) {
  const { id, question, scope, status, text = "", answer, error } = turn;
  const open = useCallback((index: number) => onOpen(id, index), [id, onOpen]);
  const linkId = useCallback((index: number) => `cite-${id}-${index}`, [id]);

  const cited = answer?.citations.map((c) => c.source) ?? [];
  const unused = answer?.unused ?? [];
  const files = [...new Set(cited.map((s) => s.file))];
  const pagesOf = (file: string) => documents.find((d) => d.name === file)?.pages;

  return (
    <>
      <h2
        className={`mb-3.5 font-semibold tracking-[-0.018em] text-balance break-words whitespace-pre-wrap ${
          question.length > 160 ? "text-lg/snug" : "text-[21px]/[1.28] sm:text-2xl/[1.28]"
        }`}
      >
        {question}
      </h2>
      {showScope && (
        <p className="-mt-1.5 mb-3.5 text-sm text-ink-3">Asked {scope || "all documents"}</p>
      )}

      {status === "pending" && <Pending scope={scope} onStop={onStop} />}

      {status === "done" && answer && (
        <>
          <Answer answer={answer} active={active} linkId={linkId} onOpen={open} />

          <footer className="space-y-3.5 pt-5 text-[14.5px] text-ink-2">
            {files.length <= 2 &&
              files.map((file) => {
                const pages = (sources: typeof cited) =>
                  sources.filter((s) => s.file === file).map((s) => s.page);
                return (
                  <div key={file} className="max-w-105 empty:hidden">
                    <PageStrip
                      title={files.length > 1 ? file : undefined}
                      total={pagesOf(file)}
                      cited={answer.inline ? pages(cited) : []}
                      unused={pages(answer.inline ? unused : cited)}
                    />
                  </div>
                );
              })}

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              {answer.inline ? (
                <p>
                  Answered from {describePages(cited)}.{unused.length > 0 && " Read but not used: "}
                  {unused.map((s, i) => (
                    <span key={s.n}>
                      {i > 0 && ", "}
                      <button
                        type="button"
                        id={linkId(cited.length + i)}
                        aria-pressed={active === cited.length + i}
                        onClick={() => open(cited.length + i)}
                        className="rounded-sm underline decoration-line-strong underline-offset-3 hover:text-ink aria-pressed:font-semibold aria-pressed:text-ink"
                      >
                        {s.file === files[0] ? "" : `${shortName(s.file)} `}p. {s.page}
                      </button>
                    </span>
                  ))}
                </p>
              ) : (
                cited.length > 0 && (
                  <p className="flex flex-wrap items-center gap-1.5">
                    The answer doesn’t say which page each part is from. It was written using
                    {answer.citations.map((c, i) => (
                      <PageChip
                        key={c.source.n}
                        id={linkId(i)}
                        label={c.label}
                        active={active === i}
                        onClick={() => open(i)}
                      />
                    ))}
                  </p>
                )
              )}
              <CopyButton text={copyText(text, cited)} />
            </div>
          </footer>
        </>
      )}

      {status === "notFound" && (
        <div className="space-y-3">
          <p className="font-serif text-xl/[1.45] sm:text-[21px]/[1.45]">{text}</p>
          <p className="text-ink-2">
            PageWise only answers from your files, so it won’t guess.
            {scope && documents.length > 1
              ? " Another document might have it."
              : " Different words might find it."}
          </p>
          <div className="flex flex-wrap gap-2.5 pt-1">
            {scope && documents.length > 1 && (
              <Button variant="solid" disabled={busy} onClick={() => onRetry(turn, "")}>
                Search all documents
              </Button>
            )}
            <Button onClick={() => onReword(question)}>Reword the question</Button>
          </div>
        </div>
      )}

      {status === "stopped" && (
        <div className="flex flex-wrap items-center gap-3 text-ink-2">
          <p>Stopped before the answer arrived.</p>
          <Button
            icon="refresh"
            disabled={busy}
            onClick={() => onRetry(turn)}
            className="h-9 text-[14.5px]"
          >
            Ask again
          </Button>
        </div>
      )}

      {status === "error" && error && (
        <div
          role="alert"
          className="flex items-start gap-3.5 rounded-sm bg-danger-soft px-5 py-4.5"
        >
          <span className="mt-0.5 text-danger">
            <Icon name="alert" size={21} strokeWidth={2} />
          </span>
          <div className="min-w-0 flex-1 space-y-3">
            <div>
              <p className="text-[16.5px] font-bold">{error.title}</p>
              <p className="break-words text-ink-2">{error.message}</p>
            </div>
            <Button icon="refresh" disabled={busy} onClick={() => onRetry(turn)}>
              Try again
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
