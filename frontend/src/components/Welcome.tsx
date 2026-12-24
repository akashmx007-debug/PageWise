import type { ReactNode } from "react";
import type { ServerState } from "../hooks/useDocuments";
import { MAX_PAGES, MAX_UPLOAD_MB } from "../limits";
import { Button, IconButton } from "./Button";
import Icon from "./Icon";
import Spinner from "./Spinner";

interface Props {
  server: ServerState;
  preparing: boolean; // the server may still be indexing its sample paper
  hasMenu: boolean;
  onMenu: () => void;
  onPickFiles: () => void;
  onReconnect: () => void;
}

const Ghost = ({ className }: { className: string }) => (
  <span className={`block h-2 rounded-xs bg-ghost ${className}`} />
);

function Status({
  server,
  preparing,
  onReconnect,
}: Pick<Props, "server" | "preparing" | "onReconnect">) {
  let content: ReactNode = null;
  if (server === "offline") {
    content = (
      <>
        <span className="mt-0.5 text-danger">
          <Icon name="alert" strokeWidth={2} />
        </span>
        <div className="flex-1 space-y-2.5">
          <p>PageWise can’t reach its server right now.</p>
          <Button icon="refresh" onClick={onReconnect} className="h-9 text-[14.5px] text-ink">
            Try again
          </Button>
        </div>
      </>
    );
  } else if (server === "waking" || preparing) {
    content = (
      <>
        <span className="mt-0.5">
          <Spinner />
        </span>
        <p className="flex-1">
          {server === "waking"
            ? "Waking up the server. It sleeps when nobody is using it, so the first load can take a few minutes. You can add a PDF while you wait."
            : "No PDF to hand? A sample paper is being prepared and will appear in your library in a few minutes."}
        </p>
      </>
    );
  }
  return (
    <div
      role="status"
      className={
        content
          ? "mt-9 flex items-start gap-3 border-t border-line-strong pt-5 text-[15px] text-ink-2"
          : ""
      }
    >
      {content}
    </div>
  );
}

/** First visit: nothing in the library yet. */
export default function Welcome({
  server,
  preparing,
  hasMenu,
  onMenu,
  onPickFiles,
  onReconnect,
}: Props) {
  return (
    <main className="flex min-w-0 flex-1 flex-col overflow-y-auto border-line desk:border-l">
      {hasMenu && (
        <div className="p-2">
          <IconButton icon="menu" label="Open library" onClick={onMenu} />
        </div>
      )}
      <div className="m-auto flex flex-wrap items-center justify-center gap-x-18 gap-y-12 px-6 py-8 sm:p-10">
        <button
          type="button"
          onClick={onPickFiles}
          aria-label="Choose a PDF"
          className="group relative hidden aspect-3/4 w-[clamp(19rem,30vw,26.25rem)] sm:block"
        >
          <span
            aria-hidden="true"
            className="absolute inset-x-2 inset-y-1 rotate-4 rounded-[3px] border border-line bg-sheet shadow-sheet transition-transform group-hover:rotate-6"
          />
          <span
            aria-hidden="true"
            className="absolute inset-x-1.5 inset-y-1 -rotate-[2.5deg] rounded-[3px] border border-line bg-sheet transition-transform group-hover:-rotate-4"
          />
          <span
            aria-hidden="true"
            className="absolute inset-0 flex flex-col gap-4 rounded-[3px] border-2 border-dashed border-ink-3 bg-sheet p-[10%] shadow-sheet"
          >
            <Ghost className="h-3.25! w-[42%]" />
            <Ghost className="w-full" />
            <Ghost className="w-[95%]" />
            <Ghost className="w-[66%]" />
            <span className="-mx-[7%] my-3 flex flex-col items-center gap-3 rounded-xs bg-marker px-4 py-7 text-on-marker">
              <Icon name="upload" size={32} strokeWidth={2} />
              <span className="text-[25px]/[1.2] font-bold tracking-[-0.02em]">
                Drop your PDF here
              </span>
            </span>
            {["w-full", "w-[97%]", "w-full", "w-[58%]", "w-full", "w-[92%]", "w-[36%]"].map(
              (w, i) => (
                <Ghost key={i} className={w} />
              )
            )}
          </span>
        </button>

        <div className="max-w-105">
          <h1 className="font-serif text-[36px]/[1.1] font-medium tracking-[-0.028em] text-balance sm:text-[46px]/[1.1]">
            Ask a document. See the page.
          </h1>
          <p className="mt-5.5 text-lg/[1.55] text-ink-2">
            Add a PDF and ask in plain English. PageWise answers from that file only, and opens the
            page behind each claim.
          </p>
          <div className="mt-5.5 flex flex-wrap items-center gap-x-3.5 gap-y-3">
            <Button variant="solid" onClick={onPickFiles} className="h-12.5 px-6 text-[17px]">
              Choose a PDF
            </Button>
            <p className="text-[14.5px]/[1.4] text-ink-2">
              Up to {MAX_UPLOAD_MB} MB and {MAX_PAGES} pages.
              <br />
              Text PDFs only, no scans yet.
            </p>
          </div>
          <Status server={server} preparing={preparing} onReconnect={onReconnect} />
        </div>
      </div>
    </main>
  );
}
