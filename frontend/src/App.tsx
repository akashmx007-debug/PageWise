import { useEffect, useRef, useState } from "react";
import { getDocuments, sendChat, uploadFiles } from "./api";
import type { ChatMessage, UploadResult } from "./types";
import Sidebar from "./components/Sidebar";
import ChatInput from "./components/ChatInput";
import Message, { TypingDots } from "./components/Message";
import EmptyState from "./components/EmptyState";
import { useTheme } from "./useTheme";

export default function App() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [documents, setDocuments] = useState<string[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<string>(""); // "" = search all documents
  const [uploadResults, setUploadResults] = useState<UploadResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [warming, setWarming] = useState(true); // backend waking up / indexing sample
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const { theme, toggle } = useTheme();

  // Poll until the backend answers with at least one document (or give up after ~5 min)
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    let attempts = 0;

    const poll = async () => {
      attempts += 1;
      try {
        const docs = await getDocuments();
        if (cancelled) return;
        setDocuments(docs);
        if (docs.length > 0) {
          setWarming(false);
          return;
        }
      } catch {
        // backend still waking up, keep trying
      }
      if (cancelled) return;
      if (attempts >= 60) {
        setWarming(false); // never leave the banner stuck
        return;
      }
      timer = setTimeout(poll, 5000);
    };

    poll();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  function addMessage(msg: Omit<ChatMessage, "id">) {
    setMessages((prev) => [...prev, { id: crypto.randomUUID(), ...msg }]);
  }

  async function handleSend(question: string) {
    const history = messages
      .filter((m) => !m.isError)
      .map((m) => ({ role: m.role, content: m.content }));

    addMessage({ role: "user", content: question });
    setLoading(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await sendChat(
        { question, history, source: selectedDoc || null },
        controller.signal
      );
      // A "not found" reply has nothing to cite, so don't show source cards for it
      const notFound = res.answer.trim().toLowerCase().startsWith("i could not find");
      addMessage({
        role: "assistant",
        content: res.answer,
        sources: notFound ? [] : res.sources,
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        addMessage({ role: "assistant", content: "Stopped.", isError: true });
      } else {
        const text = err instanceof Error ? err.message : "Something went wrong";
        addMessage({ role: "assistant", content: text, isError: true });
      }
    } finally {
      setLoading(false);
      abortRef.current = null;
    }
  }

  function handleStop() {
    abortRef.current?.abort();
  }

  async function handleUpload(files: File[]) {
    setUploading(true);
    try {
      setUploadResults(await uploadFiles(files));
      setDocuments(await getDocuments());
      setWarming(false);
    } catch (err) {
      const text = err instanceof Error ? err.message : "Upload failed";
      setUploadResults([{ filename: "Upload", status: "error", chunks_added: 0, message: text }]);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="flex h-dvh overflow-hidden bg-slate-100 dark:bg-slate-900">
      <Sidebar
        documents={documents}
        results={uploadResults}
        uploading={uploading}
        onUpload={handleUpload}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="pagewise-workspace-bg flex min-w-0 flex-1 flex-col">
        <header className="pagewise-header-bg flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-700 sm:gap-4 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open documents menu"
              className="shrink-0 rounded-lg border border-slate-300 bg-white/80 px-2.5 py-1.5 text-sm text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-700 md:hidden"
            >
              ☰
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-semibold text-slate-800 dark:text-slate-100 sm:text-xl">
                PageWise
              </h1>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                Chat with your documents · answers cite the page
              </p>
            </div>
          </div>
          <div className="flex w-full items-center gap-2 sm:w-auto sm:gap-4">
            <select
              value={selectedDoc}
              onChange={(e) => setSelectedDoc(e.target.value)}
              className="min-w-0 flex-1 truncate rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-800 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 sm:flex-none sm:px-3 sm:py-1"
            >
              <option value="">All documents</option>
              {documents.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <button
              onClick={() => setMessages([])}
              className="shrink-0 whitespace-nowrap text-xs text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 sm:text-sm"
            >
              Clear chat
            </button>
            <button
              onClick={toggle}
              aria-label="Toggle dark mode"
              className="shrink-0 whitespace-nowrap rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700 sm:px-3 sm:py-1 sm:text-sm"
            >
              {theme === "dark" ? "☀️ Light" : "🌙 Dark"}
            </button>
          </div>
        </header>

        {warming && (
          <div className="mx-4 mt-3 flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900 dark:border-amber-700/50 dark:bg-amber-900/20 dark:text-amber-200 sm:mx-6 sm:mt-4 sm:px-4 sm:py-3 sm:text-sm">
            <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-amber-500 border-t-transparent" />
            <span>
              Waking up the server and indexing the sample document. This can take a few
              minutes on first load. You can ask questions once rag_survey.pdf appears in
              the sidebar.
            </span>
          </div>
        )}

        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
          {messages.length === 0 && !loading ? (
            <EmptyState onPick={handleSend} />
          ) : (
            messages.map((m) => <Message key={m.id} message={m} />)
          )}

          {loading && (
            <div className="flex items-center gap-3">
              <TypingDots />
              <button
                onClick={handleStop}
                className="rounded-full border border-slate-300 bg-white px-3 py-1 text-xs text-slate-600 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                ■ Stop
              </button>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <ChatInput onSend={handleSend} disabled={loading || warming} />
      </main>
    </div>
  );
}