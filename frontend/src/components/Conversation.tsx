import { useEffect, useRef, type RefObject } from "react";
import type { DocumentInfo, Turn } from "../types";
import { Button, IconButton } from "./Button";
import ChatInput from "./ChatInput";
import EmptyState from "./EmptyState";
import Icon from "./Icon";
import Message from "./Message";

interface Props {
  turns: Turn[];
  documents: DocumentInfo[];
  scope: string; // "" = all documents
  busy: boolean;
  wide: boolean; // the reader is closed, so lines may run a little longer
  hasMenu: boolean; // the library is behind a menu button
  draft: string;
  inputRef: RefObject<HTMLTextAreaElement | null>;
  openCitation: { turnId: string; index: number } | null;
  onDraft: (text: string) => void;
  onAsk: (question: string) => void;
  onRetry: (turn: Turn, scope?: string) => void;
  onReword: (question: string) => void;
  onStop: () => void;
  onClear: () => void;
  onOpen: (turnId: string, index: number) => void;
  onMenu: () => void;
}

export default function Conversation(props: Props) {
  const { turns, documents, scope, busy, wide, hasMenu, draft, inputRef, openCitation } = props;
  const pages = documents.find((d) => d.name === scope)?.pages;
  const title = scope || "All documents";
  const meta = scope
    ? pages && `${pages} ${pages === 1 ? "page" : "pages"}`
    : `${documents.length} files`;
  const column = wide ? "max-w-185" : "max-w-160";
  const severalScopes = turns.some((t) => t.scope !== turns[0].scope);

  // Bring a new question to the top, so its answer reads from the start
  const lastId = turns.at(-1)?.id;
  const opening = useRef(true);
  useEffect(() => {
    // Coming back from the library, start there instead of gliding down from the top
    const jump = opening.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    opening.current = false;
    if (!lastId) return;
    document
      .getElementById(`turn-${lastId}`)
      ?.scrollIntoView({ block: "start", behavior: jump ? "instant" : "smooth" });
  }, [lastId]);

  return (
    <main className="flex min-w-0 flex-1 flex-col border-line bg-panel split:border-r desk:border-l">
      <header className="flex h-15 shrink-0 items-center gap-1 border-b border-line px-2 sm:px-5 desk:px-10">
        {hasMenu ? (
          <>
            <IconButton icon="menu" label="Open library" onClick={props.onMenu} />
            <button
              type="button"
              onClick={props.onMenu}
              title="Choose which document to ask"
              className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg px-1.5 text-left"
            >
              <span className="truncate font-semibold">{title}</span>
              <span className="hidden whitespace-nowrap text-ink-3 sm:inline">{meta}</span>
              <span className="text-ink-3">
                <Icon name="down" size={16} />
              </span>
            </button>
          </>
        ) : (
          <p className="flex min-w-0 flex-1 items-baseline gap-2.5">
            <span className="truncate font-semibold">{title}</span>
            <span className="whitespace-nowrap text-ink-3">{meta}</span>
          </p>
        )}
        {turns.length > 0 && (
          <Button
            icon="clear"
            onClick={props.onClear}
            className="h-9 border-transparent px-2.5 text-[14.5px] font-medium text-ink-2 hover:text-ink desk:-mr-2.5"
          >
            Clear
          </Button>
        )}
      </header>

      {/* Its height is measured in cqh below, so the newest entry can always reach the top */}
      <div className="@container-[size] min-h-0 flex-1 overflow-y-auto">
        {turns.length === 0 ? (
          <div className="flex min-h-[100cqh] flex-col px-4.5 py-8 sm:px-10">
            <EmptyState scope={scope} onPick={props.onAsk} />
          </div>
        ) : (
          <div className="px-4.5 sm:px-8 desk:px-10">
            <h1 className="sr-only">Questions about {scope || "all documents"}</h1>
            {turns.map((turn, i) => (
              <section
                key={turn.id}
                id={`turn-${turn.id}`}
                className={`mx-auto pt-8 pb-9 ${column} ${i > 0 ? "border-t border-line" : ""} ${
                  i === turns.length - 1 ? "min-h-[100cqh] pb-16" : ""
                }`}
              >
                <Message
                  turn={turn}
                  documents={documents}
                  active={openCitation?.turnId === turn.id ? openCitation.index : null}
                  showScope={severalScopes}
                  busy={busy}
                  onOpen={props.onOpen}
                  onRetry={props.onRetry}
                  onReword={props.onReword}
                  onStop={props.onStop}
                />
              </section>
            ))}
          </div>
        )}
      </div>

      <div className="relative shrink-0 px-3 pb-4 sm:px-8 sm:pb-5.5 desk:px-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-full mr-3 h-12 bg-linear-to-t from-panel to-transparent"
        />
        <div className={`mx-auto ${turns.length > 0 ? column : "max-w-150"}`}>
          <ChatInput
            value={draft}
            onChange={props.onDraft}
            onSend={props.onAsk}
            placeholder={scope ? `Ask ${scope} a question` : "Ask all documents a question"}
            disabled={false}
            busy={busy}
            inputRef={inputRef}
          />
        </div>
      </div>
    </main>
  );
}
