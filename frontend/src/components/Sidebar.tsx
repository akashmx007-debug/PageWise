import type { ServerState } from "../hooks/useDocuments";
import { LIMITS_TEXT } from "../limits";
import type { DocumentInfo } from "../types";
import { Button, IconButton } from "./Button";
import Logo from "./Logo";
import PageThumb from "./PageThumb";
import Spinner from "./Spinner";

interface Props {
  documents: DocumentInfo[];
  scope: string | null; // the document being asked; "" = all of them, null = none highlighted
  server: ServerState;
  uploading: number;
  theme: "light" | "dark";
  onScope: (name: string) => void;
  onPickFiles: () => void;
  onToggleTheme: () => void;
  onNavigate: () => void;
}

function Item({
  name,
  meta,
  active,
  stacked,
  onClick,
}: {
  name: string;
  meta?: string;
  active: boolean;
  stacked?: boolean;
  onClick: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        aria-current={active || undefined}
        title={name}
        className={`flex w-full items-center gap-3 rounded-[9px] px-2.5 py-2 text-left transition-colors ${
          active ? "bg-sheet ring-1 ring-line" : "hover:bg-ink/5"
        }`}
      >
        <span className="relative flex h-10 w-8 shrink-0 items-center justify-center">
          {stacked && (
            <span className="absolute top-0 left-1">
              <PageThumb />
            </span>
          )}
          <span className={stacked ? "absolute top-1 left-0" : ""}>
            <PageThumb marked={active} />
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span
            className={`block truncate text-[15px] ${active ? "font-semibold" : "font-medium"}`}
          >
            {name}
          </span>
          {meta && <span className="block text-[13.5px] text-ink-3">{meta}</span>}
        </span>
      </button>
    </li>
  );
}

export default function Sidebar({
  documents,
  scope,
  server,
  uploading,
  theme,
  onScope,
  onPickFiles,
  onToggleTheme,
  onNavigate,
}: Props) {
  const loading = documents.length === 0 && (server === "connecting" || server === "waking");

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4.5 px-3.5 py-4">
      <div className="flex h-8.5 items-center gap-2.5 px-1.5">
        <a href="#ask" onClick={onNavigate} className="flex flex-1 items-center gap-2.5 rounded-md">
          <Logo />
          <span className="text-lg font-bold tracking-[-0.015em]">PageWise</span>
        </a>
        <IconButton
          icon={theme === "dark" ? "sun" : "moon"}
          label={theme === "dark" ? "Use light theme" : "Use dark theme"}
          onClick={onToggleTheme}
        />
      </div>

      <nav aria-label="Library" className="flex min-h-0 flex-1 flex-col gap-1.5">
        <div className="flex items-baseline justify-between px-2.5">
          <h2 className="text-[14.5px] font-semibold">Library</h2>
          <a
            href="#library"
            onClick={onNavigate}
            className="rounded-sm py-0.5 text-sm text-ink-2 underline decoration-line-strong underline-offset-3 hover:text-ink pointer-coarse:py-2"
          >
            Manage
          </a>
        </div>

        {loading ? (
          <div aria-hidden="true" className="space-y-1">
            {["w-32", "w-24", "w-28"].map((w) => (
              <div key={w} className="flex animate-pulse items-center gap-3 px-2.5 py-2">
                <span className="ml-0.5 h-9 w-7 rounded-xs bg-line-strong/60" />
                <span className="space-y-2">
                  <span className={`block h-3 rounded-xs bg-line-strong/60 ${w}`} />
                  <span className="block h-2.5 w-14 rounded-xs bg-line-strong/60" />
                </span>
              </div>
            ))}
          </div>
        ) : documents.length === 0 ? (
          <p className="px-2.5 text-[14.5px] text-ink-2">
            Nothing here yet. Your PDFs will line up on this side.
          </p>
        ) : (
          <ul className="-mx-1 min-h-0 flex-1 space-y-0.5 overflow-y-auto px-1 py-0.5">
            {documents.length > 1 && (
              <Item
                name="All documents"
                meta={`${documents.length} files`}
                active={scope === ""}
                stacked
                onClick={() => onScope("")}
              />
            )}
            {documents.map((d) => (
              <Item
                key={d.name}
                name={d.name}
                meta={d.pages ? `${d.pages} ${d.pages === 1 ? "page" : "pages"}` : undefined}
                active={scope === d.name}
                onClick={() => onScope(d.name)}
              />
            ))}
          </ul>
        )}
      </nav>

      <div className="space-y-2">
        {uploading > 0 && (
          <a
            href="#library"
            onClick={onNavigate}
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[14.5px] font-medium hover:bg-ink/5"
          >
            <Spinner size={16} />
            {uploading === 1 ? "Adding 1 file" : `Adding ${uploading} files`}
          </a>
        )}
        <Button icon="plus" onClick={onPickFiles} className="w-full bg-panel">
          Add PDFs
        </Button>
        <p className="text-center text-[13px] text-ink-3">{LIMITS_TEXT}</p>
      </div>
    </div>
  );
}
