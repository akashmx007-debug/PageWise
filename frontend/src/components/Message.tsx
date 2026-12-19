import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import type { ChatMessage } from "../types";

const STAGES = [
  "Thinking…",
  "Searching your documents…",
  "Reading the relevant sections…",
  "Writing the answer…",
];

export function TypingDots() {
  const [stage, setStage] = useState(0);

  // Move to the next status word every 2.5 s, and stay on the last one
  useEffect(() => {
    const id = setInterval(() => setStage((s) => Math.min(s + 1, STAGES.length - 1)), 2500);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="flex justify-start">
      <div className="flex items-center gap-3 rounded-2xl bg-gray-100 px-4 py-3 dark:bg-slate-700">
        <div className="flex gap-1">
          {[0, 150, 300].map((delay) => (
            <span
              key={delay}
              className="h-2 w-2 animate-bounce rounded-full bg-gray-400 dark:bg-slate-400"
              style={{ animationDelay: `${delay}ms` }}
            />
          ))}
        </div>
        <span key={stage} className="animate-pulse text-sm text-gray-500 dark:text-slate-300">
          {STAGES[stage]}
        </span>
      </div>
    </div>
  );
}

export default function Message({ message }: { message: ChatMessage }) {
  const [showSources, setShowSources] = useState(false);
  const [copied, setCopied] = useState(false);
  const isUser = message.role === "user";
  const sources = message.sources ?? [];

  const copy = async () => {
    await navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[92%] break-words rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed sm:max-w-[85%] sm:px-4 sm:py-3 ${
          isUser
            ? "bg-blue-600 text-white"
            : message.isError
            ? "border border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
            : "bg-gray-100 text-gray-900 dark:bg-slate-700 dark:text-slate-100"
        }`}
      >
        {isUser || message.isError ? (
          <p className="whitespace-pre-wrap">{message.content}</p>
        ) : (
          <ReactMarkdown
            components={{
              p: (props) => <p className="mb-2 last:mb-0" {...props} />,
              ul: (props) => <ul className="mb-2 list-disc space-y-1 pl-5" {...props} />,
              ol: (props) => <ol className="mb-2 list-decimal space-y-1 pl-5" {...props} />,
              strong: (props) => <strong className="font-semibold" {...props} />,
              code: (props) => (
                <code
                  className="rounded bg-gray-200 px-1 py-0.5 text-xs dark:bg-slate-600"
                  {...props}
                />
              ),
            }}
          >
            {message.content}
          </ReactMarkdown>
        )}

        {!isUser && !message.isError && (
          <div className="mt-2 flex items-center gap-3 text-xs text-gray-500 dark:text-slate-400">
            {sources.length > 0 && (
              <button
                onClick={() => setShowSources(!showSources)}
                className="hover:text-gray-800 dark:hover:text-slate-100"
              >
                {showSources ? "▾" : "▸"} {sources.length} source{sources.length > 1 ? "s" : ""}
              </button>
            )}
            <button onClick={copy} className="hover:text-gray-800 dark:hover:text-slate-100">
              {copied ? "Copied ✓" : "Copy"}
            </button>
          </div>
        )}

        {showSources && (
          <div className="mt-2 space-y-2">
            {sources.map((s) => (
              <div
                key={s.n}
                className="rounded-lg border border-gray-200 bg-white p-2 text-xs dark:border-slate-600 dark:bg-slate-800"
              >
                <div className="mb-1 font-medium text-gray-700 dark:text-slate-200">
                  [{s.n}] {s.file} · page {s.page}
                </div>
                <p className="line-clamp-4 text-gray-500 dark:text-slate-400">{s.text}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}