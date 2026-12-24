import { useState } from "react";
import { LIMITS_TEXT, SAMPLE_FILE } from "../limits";
import type { DocumentInfo, Upload } from "../types";
import { Button, IconButton } from "./Button";
import DropSheet from "./DropSheet";
import Icon from "./Icon";
import PageThumb from "./PageThumb";
import UploadList from "./UploadList";

interface Props {
  documents: DocumentInfo[];
  uploads: Upload[];
  hasMenu: boolean;
  hasTray: boolean; // room for the upload tray beside the list
  onAsk: (name: string) => void;
  onPickFiles: () => void;
  onRemoveUpload: (id: string) => void;
  onClearFinished: () => void;
  onMenu: () => void;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Every document in one place, with uploads beside it. */
export default function LibraryView(props: Props) {
  const { documents, uploads, hasMenu, hasTray, onAsk, onPickFiles } = props;
  const [search, setSearch] = useState("");

  const counted = documents.length > 0 && documents.every((d) => d.pages);
  const totalPages = documents.reduce((sum, d) => sum + (d.pages ?? 0), 0);
  const shown = documents.filter((d) => d.name.toLowerCase().includes(search.trim().toLowerCase()));
  const list = (
    <UploadList
      uploads={uploads}
      onRemove={props.onRemoveUpload}
      onClearFinished={props.onClearFinished}
    />
  );

  return (
    <>
      <main className="min-w-0 flex-1 overflow-y-auto border-line bg-panel split:border-r desk:border-l">
        <div className="mx-auto max-w-195 space-y-6.5 px-4.5 py-5 sm:px-10 sm:py-8.5">
          {hasMenu && (
            <div className="-mt-2 -ml-2 flex items-center gap-1">
              <IconButton icon="menu" label="Open library" onClick={props.onMenu} />
              <a
                href="#ask"
                className="flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-[14.5px] font-medium text-ink-2 hover:text-ink"
              >
                <Icon name="back" size={16} />
                Back to questions
              </a>
            </div>
          )}

          <div className="flex flex-wrap items-end gap-x-5 gap-y-4">
            <div className="flex-1 basis-60 space-y-1">
              <h1 className="font-serif text-[34px]/[1.15] font-medium tracking-[-0.02em]">
                Library
              </h1>
              <p className="text-ink-2">
                {documents.length === 0
                  ? "Your PDFs will be listed here"
                  : `${plural(documents.length, "document")}${counted ? `, ${plural(totalPages, "page")}` : ""} ready to ask`}
              </p>
            </div>
            {documents.length > 3 && (
              <label className="relative block w-full sm:w-57.5">
                <span className="sr-only">Find a document</span>
                <span className="pointer-events-none absolute top-3 left-3 text-ink-3">
                  <Icon name="search" />
                </span>
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Find a document"
                  className="h-10.5 w-full rounded-[9px] border border-line-strong bg-panel pr-3 pl-10 text-[15px] placeholder:text-ink-3 pointer-coarse:text-base"
                />
              </label>
            )}
            {!hasTray && (
              <div className="w-full space-y-1.5">
                <Button variant="solid" icon="upload" onClick={onPickFiles} className="w-full">
                  Choose PDFs
                </Button>
                <p className="text-center text-sm text-ink-3">{LIMITS_TEXT}. No scans yet.</p>
              </div>
            )}
          </div>

          {!hasTray && list}

          {documents.length > 0 && (
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b-[1.5px] border-ink text-sm text-ink-3 *:pb-2.5 *:font-medium">
                  <th scope="col">Document</th>
                  {counted && (
                    <>
                      <th scope="col" className="hidden w-24 pr-4 text-right sm:table-cell">
                        Pages
                      </th>
                      <th scope="col" className="hidden w-28 pr-4 text-right sm:table-cell">
                        Passages
                      </th>
                    </>
                  )}
                  <th scope="col" className="w-20">
                    <span className="sr-only">Ask</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {shown.map((d) => (
                  <tr key={d.name} className="border-b border-line *:py-2.5 last:border-0">
                    <th scope="row" className="max-w-0 pr-4 font-semibold">
                      <span className="flex items-center gap-3.5">
                        <PageThumb large marked={d.name === SAMPLE_FILE} />
                        <span className="min-w-0">
                          <span className="block truncate" title={d.name}>
                            {d.name}
                          </span>
                          <span className="block text-sm font-normal text-ink-3">
                            {d.name === SAMPLE_FILE && "Sample paper"}
                            {d.pages && (
                              <span className="sm:hidden">{`${d.name === SAMPLE_FILE ? ", " : ""}${plural(d.pages, "page")}`}</span>
                            )}
                          </span>
                        </span>
                      </span>
                    </th>
                    {counted && (
                      <>
                        <td className="hidden pr-4 text-right text-ink-2 tabular-nums sm:table-cell">
                          {d.pages}
                        </td>
                        <td className="hidden pr-4 text-right text-ink-2 tabular-nums sm:table-cell">
                          {d.passages}
                        </td>
                      </>
                    )}
                    <td className="text-right">
                      <Button
                        onClick={() => onAsk(d.name)}
                        aria-label={`Ask ${d.name}`}
                        className="ml-auto h-9 text-[14.5px] pointer-coarse:h-11"
                      >
                        Ask
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {documents.length > 0 && shown.length === 0 && (
            <p className="text-ink-2">No document is called “{search}”.</p>
          )}
        </div>
      </main>

      {hasTray && (
        <aside
          aria-label="Add PDFs"
          className="w-[clamp(20rem,34vw,28.5rem)] shrink-0 space-y-6 overflow-y-auto px-7 py-8.5"
        >
          <DropSheet className="mx-auto h-70 max-w-68">
            <span className="grid size-12.5 place-items-center rounded-full bg-marker text-on-marker">
              <Icon name="upload" size={24} strokeWidth={2} />
            </span>
            <p className="text-[19px] font-bold tracking-[-0.01em]">Drop PDFs here</p>
            <Button variant="solid" onClick={onPickFiles}>
              Choose files
            </Button>
            <p className="text-sm text-ink-2">
              {LIMITS_TEXT}.
              <br />
              No scans yet.
            </p>
          </DropSheet>
          {list}
        </aside>
      )}
    </>
  );
}
