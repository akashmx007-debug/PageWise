import { useRef } from "react";
import type { UploadResult } from "../types";

interface Props {
  documents: string[];
  results: UploadResult[];
  uploading: boolean;
  onUpload: (files: File[]) => void;
  open?: boolean;
  onClose?: () => void;
}

export default function Sidebar({
  documents,
  results,
  uploading,
  onUpload,
  open = false,
  onClose,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length > 0) onUpload(files);
    e.target.value = ""; // allow re-selecting the same file later
  }

  return (
    <>
      {/* Mobile backdrop */}
      {open && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 backdrop-blur-[1px] md:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`pagewise-sidebar-bg fixed inset-y-0 left-0 z-40 w-72 max-w-[85vw] shrink-0 overflow-y-auto border-r border-slate-200 p-4 transition-transform duration-200 ease-out dark:border-slate-700 md:static md:z-auto md:max-w-none md:translate-x-0 ${
          open ? "translate-x-0 shadow-xl" : "-translate-x-full"
        }`}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Documents</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close documents menu"
            className="rounded-lg px-2 py-1 text-lg leading-none text-slate-500 hover:bg-slate-200/60 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-100 md:hidden"
          >
            ×
          </button>
        </div>

      <input
        ref={inputRef}
        type="file"
        accept="application/pdf"
        multiple
        className="hidden"
        onChange={handleChange}
      />
      <button
        onClick={() => inputRef.current?.click()}
        disabled={uploading}
        className="w-full rounded-lg border-2 border-dashed border-slate-300 px-4 py-6 text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
      >
        {uploading ? "Uploading and indexing…" : "Click to upload PDFs"}
      </button>

      {results.length > 0 && (
        <ul className="mt-3 space-y-1 text-xs">
          {results.map((r, i) => (
            <li
              key={i}
              className={
                r.status === "error"
                  ? "text-red-600 dark:text-red-400"
                  : "text-emerald-600 dark:text-emerald-400"
              }
            >
              {r.filename}: {r.message}
            </li>
          ))}
        </ul>
      )}

      <h3 className="mb-2 mt-6 text-sm font-medium text-slate-500 dark:text-slate-400">
        Indexed files
      </h3>
      <ul className="space-y-2">
        {documents.map((d) => (
          <li key={d} className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
            <span>📄</span>
            <span className="break-all">{d}</span>
          </li>
        ))}
        {documents.length === 0 && (
          <li className="text-sm text-slate-400 dark:text-slate-500">No documents yet</li>
        )}
      </ul>
      </aside>
    </>
  );
}