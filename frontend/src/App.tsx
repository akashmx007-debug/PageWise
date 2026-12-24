import { useCallback, useRef, useState } from "react";
import { DESK, SPLIT } from "./breakpoints";
import { useChat } from "./hooks/useChat";
import { useDocuments } from "./hooks/useDocuments";
import { useFileDrop } from "./hooks/useFileDrop";
import { useMediaQuery } from "./hooks/useMediaQuery";
import { isActive, useUploads } from "./hooks/useUploads";
import { goTo, useView } from "./hooks/useView";
import { describePages } from "./lib/citations";
import type { Turn } from "./types";
import { useTheme } from "./useTheme";
import Conversation from "./components/Conversation";
import Drawer from "./components/Drawer";
import LibraryView from "./components/LibraryView";
import PageRail from "./components/PageRail";
import Reader, { ReaderPlaceholder } from "./components/Reader";
import Sidebar from "./components/Sidebar";
import Welcome from "./components/Welcome";

/** What a screen reader should hear about the latest question. */
function describeProgress(turn: Turn | undefined): string {
  if (!turn) return "";
  if (turn.status === "pending") return `Looking through ${turn.scope || "all documents"}`;
  if (turn.status === "done") {
    const pages = describePages(turn.answer?.citations.map((c) => c.source) ?? []);
    return pages ? `Answer ready, from ${pages}` : "Answer ready";
  }
  if (turn.status === "notFound") return turn.text ?? "No answer found";
  return ""; // errors are announced by their own alert
}

export default function App() {
  const { theme, toggle } = useTheme();
  const view = useView();
  const hasThreePanes = useMediaQuery(DESK);
  const hasTwoPanes = useMediaQuery(SPLIT);

  const { documents, server, preparing, refresh, reconnect } = useDocuments();
  const uploads = useUploads(refresh);
  const chat = useChat();

  const [selected, setSelected] = useState(""); // "" = search all documents
  const [draft, setDraft] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [citation, setCitation] = useState<{ turnId: string; index: number } | null>(null);
  const [readerOpen, setReaderOpen] = useState(true); // the pane on wide screens
  const [sheetOpen, setSheetOpen] = useState(false); // the sheet on phones
  const filesRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // With a single document there is nothing to choose, and a file can vanish when the server restarts
  const scope =
    documents.length === 1
      ? documents[0].name
      : documents.some((d) => d.name === selected)
        ? selected
        : "";
  const citedTurn = chat.turns.find((t) => t.id === citation?.turnId && t.status === "done");

  // ---------- documents ----------
  const addFiles = (files: File[]) => {
    uploads.add(files);
    setMenuOpen(false);
    goTo("library"); // where their progress shows
  };
  const dragging = useFileDrop(addFiles);
  const pickFiles = () => filesRef.current?.click();

  const focusInput = () => requestAnimationFrame(() => inputRef.current?.focus());
  // Focusing a field on a touch screen opens a keyboard over half the page
  const hasTouchKeyboard = () => window.matchMedia("(pointer: coarse)").matches;
  const askAbout = (name: string) => {
    setSelected(name);
    setMenuOpen(false);
    goTo("ask");
    if (!hasTouchKeyboard()) focusInput();
  };

  // ---------- questions ----------
  const showAnswer = (turn: Turn) => {
    if (turn.status === "done" && turn.answer?.citations.length)
      setCitation({ turnId: turn.id, index: 0 });
  };
  const ask = (question: string) => {
    if (chat.pending) return;
    setDraft("");
    if (hasTouchKeyboard()) inputRef.current?.blur();
    void chat.ask(question, scope).then(showAnswer);
  };
  const retry = (turn: Turn, inScope?: string) => {
    if (inScope !== undefined) setSelected(inScope); // follow-ups should look in the same place
    void chat.retry(turn, inScope).then(showAnswer);
  };
  const reword = (question: string) => {
    setDraft(question);
    focusInput();
  };
  const clear = () => {
    chat.clear();
    setCitation(null);
    setSheetOpen(false);
  };

  // ---------- cited pages ----------
  const openCitation = useCallback((turnId: string, index: number) => {
    setCitation({ turnId, index });
    setReaderOpen(true);
    setSheetOpen(true);
  }, []);
  const step = (index: number) => {
    if (!citation) return;
    setCitation({ ...citation, index });
    document
      .getElementById(`cite-${citation.turnId}-${index}`)
      ?.scrollIntoView({ block: "nearest" });
  };

  const reader = (onClose: () => void) =>
    citedTurn && citation ? (
      <Reader
        turn={citedTurn}
        index={citation.index}
        documents={documents}
        onStep={step}
        onClose={onClose}
      />
    ) : (
      <ReaderPlaceholder scope={scope} documents={documents} />
    );

  const sidebar = (
    <Sidebar
      documents={documents}
      scope={view === "library" ? null : scope}
      server={server}
      uploading={uploads.uploads.filter(isActive).length}
      theme={theme}
      onScope={askAbout}
      onPickFiles={pickFiles}
      onToggleTheme={toggle}
      onNavigate={() => setMenuOpen(false)}
    />
  );
  const menu = { hasMenu: !hasThreePanes, onMenu: () => setMenuOpen(true) };

  return (
    <div className="flex h-dvh overflow-hidden bg-desk text-[15.5px] text-ink">
      <input
        ref={filesRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        hidden
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = ""; // allow re-selecting the same file later
          if (files.length > 0) addFiles(files);
        }}
      />

      {hasThreePanes ? (
        <div className="flex w-67 shrink-0 flex-col">{sidebar}</div>
      ) : (
        <Drawer side="left" label="Library" open={menuOpen} onClose={() => setMenuOpen(false)}>
          {sidebar}
        </Drawer>
      )}

      {view === "library" ? (
        <LibraryView
          documents={documents}
          uploads={uploads.uploads}
          hasTray={hasTwoPanes}
          onAsk={askAbout}
          onPickFiles={pickFiles}
          onRemoveUpload={uploads.remove}
          onClearFinished={uploads.clearFinished}
          {...menu}
        />
      ) : documents.length === 0 ? (
        // Say nothing for the first moment: most of the time the documents are about to appear
        server === "connecting" ? (
          <main aria-busy="true" className="flex-1 border-line bg-panel desk:border-l" />
        ) : (
          <Welcome
            server={server}
            preparing={preparing}
            onPickFiles={pickFiles}
            onReconnect={reconnect}
            {...menu}
          />
        )
      ) : (
        <>
          <Conversation
            turns={chat.turns}
            documents={documents}
            scope={scope}
            busy={chat.pending}
            wide={!hasTwoPanes || !readerOpen}
            draft={draft}
            inputRef={inputRef}
            openCitation={
              hasTwoPanes ? (readerOpen ? citation : null) : sheetOpen ? citation : null
            }
            onDraft={setDraft}
            onAsk={ask}
            onRetry={retry}
            onReword={reword}
            onStop={chat.stop}
            onClear={clear}
            onOpen={openCitation}
            {...menu}
          />
          {!hasTwoPanes ? (
            <Drawer
              side="bottom"
              label="Cited page"
              open={sheetOpen && citedTurn !== undefined}
              onClose={() => setSheetOpen(false)}
            >
              <div className="flex min-h-0 flex-1 flex-col px-3.5 pt-3 pb-4">
                {reader(() => setSheetOpen(false))}
              </div>
            </Drawer>
          ) : readerOpen ? (
            <aside
              aria-label="Cited page"
              className="flex w-[clamp(23.75rem,36vw,32.25rem)] shrink-0 flex-col px-6 pt-3 pb-5"
            >
              {reader(() => setReaderOpen(false))}
            </aside>
          ) : (
            <PageRail turns={chat.turns} onOpen={openCitation} onShow={() => setReaderOpen(true)} />
          )}
        </>
      )}

      <p role="status" className="sr-only">
        {describeProgress(chat.turns.at(-1))}
      </p>

      {dragging && (
        <div className="pointer-events-none fixed inset-0 z-50 grid place-items-center bg-desk/90">
          <p className="rounded-[3px] border-2 border-dashed border-ink bg-marker px-12 py-16 text-2xl font-bold text-on-marker shadow-sheet">
            Drop to add to your library
          </p>
        </div>
      )}
    </div>
  );
}
