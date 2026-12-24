import { isActive } from "../hooks/useUploads";
import type { Upload } from "../types";
import { IconButton } from "./Button";
import Icon from "./Icon";
import Spinner from "./Spinner";

const size = (bytes: number) =>
  bytes < 100_000
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

function Row({ upload, onRemove }: { upload: Upload; onRemove: () => void }) {
  const { name, status, progress, message } = upload;
  const failed = status === "error";
  const percent = Math.round(progress * 100);

  return (
    <li className="flex items-start gap-3 border-b border-line py-2.75">
      <span
        className={`grid size-5.5 shrink-0 place-items-center ${failed ? "text-danger" : status === "added" ? "text-good" : "text-ink-3"}`}
      >
        {status === "uploading" || status === "indexing" ? (
          <Spinner />
        ) : (
          <Icon name={failed ? "alert" : status === "added" ? "check" : "files"} strokeWidth={2} />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline gap-2">
          <span className="truncate text-[15px] font-semibold" title={name}>
            {name}
          </span>
          <span className="text-[13.5px] whitespace-nowrap text-ink-3">{size(upload.size)}</span>
        </p>
        {status === "uploading" ? (
          <div
            role="progressbar"
            aria-label={`Uploading ${name}`}
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            className="mt-2 mb-1 h-1.5 overflow-hidden rounded-[1px] bg-ghost"
          >
            <div className="h-full bg-ink transition-[width]" style={{ width: `${percent}%` }} />
          </div>
        ) : (
          <p className={`text-[14.5px] break-words ${failed ? "text-danger" : "text-ink-2"}`}>
            {status === "waiting"
              ? "Waiting for its turn"
              : status === "indexing"
                ? "Reading and indexing pages"
                : message}
          </p>
        )}
      </div>
      {/* The server finishes a file it has already received, so there is nothing to cancel then */}
      {status !== "indexing" && (
        <IconButton
          icon="close"
          label={isActive(upload) ? `Cancel ${name}` : `Dismiss ${name}`}
          onClick={onRemove}
          className="-my-1.5 size-8 text-ink-3"
        />
      )}
    </li>
  );
}

interface Props {
  uploads: Upload[];
  onRemove: (id: string) => void;
  onClearFinished: () => void;
}

export default function UploadList({ uploads, onRemove, onClearFinished }: Props) {
  if (uploads.length === 0) return null;
  const active = uploads.filter(isActive).length;
  const failed = uploads.filter((u) => u.status === "error").length;
  const title =
    active > 0
      ? `Adding ${active} ${active === 1 ? "file" : "files"}`
      : failed > 0
        ? `${failed} ${failed === 1 ? "file needs" : "files need"} another look`
        : "All done";

  return (
    <section aria-label="Uploads">
      <div className="flex items-baseline gap-2.5 pb-1">
        <h2 className="flex-1 text-[16.5px] font-bold" aria-live="polite">
          {title}
        </h2>
        {active < uploads.length && (
          <button
            type="button"
            onClick={onClearFinished}
            className="rounded-sm py-0.5 text-[14.5px] text-ink-2 underline decoration-line-strong underline-offset-3 hover:text-ink pointer-coarse:py-2"
          >
            Clear finished
          </button>
        )}
      </div>
      <ul>
        {uploads.map((u) => (
          <Row key={u.id} upload={u} onRemove={() => onRemove(u.id)} />
        ))}
      </ul>
    </section>
  );
}
