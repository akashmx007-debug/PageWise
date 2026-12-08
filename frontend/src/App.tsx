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
  const bottomRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const { theme, toggle } = useTheme();

  useEffect(() => {
    getDocuments().then(setDocuments).catch(() => {});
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
    } catch (err) {
      const text = err instanceof Error ? err.message : "Upload failed";
      setUploadResults([{ filename: "Upload", status: "error", chunks_added: 0, message: text }]);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="flex h-screen bg-slate-100 dark:bg-slate-900">
      <Sidebar
        documents={documents}
        results={uploadResults}
        uploading={uploading}
        onUpload={handleUpload}
      />

      <main className="flex flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4 dark:border-slate-700 dark:bg-slate-800">
          <div>
            <h1 className="text-xl font-semibold text-slate-800 dark:text-slate-100">PageWise</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Chat with your documents · answers cite the page
            </p>
          </div>
          <div className="flex items-center gap-4">
            <select
              value={selectedDoc}
              onChange={(e) => setSelectedDoc(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-sm text-slate-800 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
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
              className="text-sm text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100"
            >
              Clear chat
            </button>
            <button
              onClick={toggle}
              aria-label="Toggle dark mode"
              className="rounded-lg border border-slate-300 px-3 py-1 text-sm text-slate-600 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              {theme === "dark" ? "☀️ Light" : "🌙 Dark"}
            </button>
          </div>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto p-6">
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

        <ChatInput onSend={handleSend} disabled={loading} />
      </main>
    </div>
  );
}