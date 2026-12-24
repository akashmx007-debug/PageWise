import { useCallback, useRef, useState } from "react";
import { uploadFile } from "../api";
import { MAX_UPLOAD_MB } from "../limits";
import type { Upload } from "../types";

/** Problems we can spot before sending anything. The server checks these again. */
function problem(file: File): string {
  if (!/\.pdf$/i.test(file.name)) return "Only PDF files are supported";
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) return `Larger than the ${MAX_UPLOAD_MB} MB limit`;
  return "";
}

export const isActive = (u: Upload) =>
  u.status === "waiting" || u.status === "uploading" || u.status === "indexing";

/** Uploads files one after another, which keeps the server inside its embedding rate limit. */
export function useUploads(onAdded: () => void) {
  const [uploads, setUploads] = useState<Upload[]>([]);
  const queue = useRef<{ id: string; file: File }[]>([]);
  const current = useRef<{ id: string; controller: AbortController } | null>(null);

  const patch = useCallback((id: string, change: Partial<Upload>) => {
    setUploads((prev) => prev.map((u) => (u.id === id ? { ...u, ...change } : u)));
  }, []);

  const work = useCallback(async () => {
    if (current.current) return; // already working through the queue
    for (let next = queue.current.shift(); next; next = queue.current.shift()) {
      const { id, file } = next;
      const controller = new AbortController();
      current.current = { id, controller };
      patch(id, { status: "uploading" });
      try {
        const result = await uploadFile(
          file,
          // Once every byte is sent, the server is reading and embedding the pages
          (progress) => patch(id, progress < 1 ? { progress } : { progress, status: "indexing" }),
          controller.signal
        );
        patch(id, {
          status: result.status,
          message:
            result.status === "added"
              ? `Ready to ask. ${result.chunks_added} ${result.chunks_added === 1 ? "passage" : "passages"} indexed`
              : result.status === "already_indexed"
                ? "Already in your library, nothing to do"
                : result.message,
        });
        if (result.status !== "error") onAdded();
      } catch (err) {
        const cancelled = err instanceof DOMException && err.name === "AbortError";
        if (!cancelled)
          patch(id, {
            status: "error",
            message: err instanceof Error ? err.message : "Upload failed",
          });
      }
    }
    current.current = null;
  }, [onAdded, patch]);

  const add = useCallback(
    (files: File[]) => {
      const added = files.map((file) => ({ id: crypto.randomUUID(), file, issue: problem(file) }));
      setUploads((prev) => [
        ...added.map(({ id, file, issue }): Upload => ({
          id,
          name: file.name,
          size: file.size,
          status: issue ? "error" : "waiting",
          progress: 0,
          message: issue,
        })),
        ...prev,
      ]);
      queue.current.push(...added.filter((a) => !a.issue));
      void work();
    },
    [work]
  );

  /** Takes a file off the list, stopping its upload if it is still being sent. */
  const remove = useCallback((id: string) => {
    queue.current = queue.current.filter((q) => q.id !== id);
    if (current.current?.id === id) current.current.controller.abort();
    setUploads((prev) => prev.filter((u) => u.id !== id));
  }, []);

  const clearFinished = useCallback(() => setUploads((prev) => prev.filter(isActive)), []);

  return { uploads, add, remove, clearFinished };
}
