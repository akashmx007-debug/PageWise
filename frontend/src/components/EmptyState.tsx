const SUGGESTIONS = [
  "Give me a short summary of this document",
  "What are the main challenges of retrieval-augmented generation?",
  "What is the difference between dense and sparse retrieval?",
  "What applications of RAG are discussed?",
];

export default function EmptyState({ onPick }: { onPick: (q: string) => void }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 px-2 text-center sm:min-h-[60vh]">
      <h2 className="text-xl font-semibold text-gray-800 dark:text-slate-100">
        Chat with your documents
      </h2>
      <p className="max-w-sm text-sm text-gray-500 dark:text-slate-400">
        Upload a PDF in the sidebar, then ask a question. Answers cite the page they came from.
      </p>
      <div className="flex max-w-md flex-wrap justify-center gap-2">
        {SUGGESTIONS.map((q) => (
          <button
            key={q}
            onClick={() => onPick(q)}
            className="rounded-full border border-gray-300 px-3 py-1.5 text-xs text-gray-700 hover:bg-gray-100 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            {q}
          </button>
        ))}
      </div>
    </div>
  );
}