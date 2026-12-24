import type { ChatRequest, ChatResponse, DocumentInfo, DocumentList, UploadResult } from "./types";

const BASE_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

export class ApiError extends Error {
  status: number; // 0 when the server could not be reached

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

/** FastAPI puts a readable reason in "detail". */
function reason(body: unknown, fallback: string): string {
  const detail = (body as { detail?: unknown } | null)?.detail;
  if (!detail) return fallback;
  return typeof detail === "string" ? detail : JSON.stringify(detail);
}

// One place that turns HTTP errors into readable messages.
async function handle<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => null); // the response may have no JSON body
    throw new ApiError(reason(body, res.statusText), res.status);
  }
  return res.json() as Promise<T>;
}

export async function sendChat(req: ChatRequest, signal?: AbortSignal): Promise<ChatResponse> {
  const res = await fetch(`${BASE_URL}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
    signal, // lets us cancel the request
  });
  return handle<ChatResponse>(res);
}

/** Uploads one file, so each can report its own progress and result. */
export function uploadFile(
  file: File,
  onProgress: (fraction: number) => void,
  signal: AbortSignal
): Promise<UploadResult> {
  // XMLHttpRequest because fetch cannot report upload progress
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const unreachable = () =>
      reject(new ApiError("The server could not be reached. Try again in a minute.", 0));

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(e.loaded / e.total);
    };
    xhr.upload.onload = () => onProgress(1);
    xhr.onerror = unreachable;
    xhr.onabort = () => reject(new DOMException("Upload cancelled", "AbortError"));
    xhr.onload = () => {
      let body: unknown = null;
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        /* handled below */
      }
      const result = Array.isArray(body) ? (body[0] as UploadResult | undefined) : undefined;
      if (xhr.status >= 200 && xhr.status < 300 && result) resolve(result);
      else reject(new ApiError(reason(body, `Upload failed (${xhr.status})`), xhr.status));
    };
    signal.addEventListener("abort", () => xhr.abort());

    const form = new FormData();
    form.append("files", file); // "files" must match the parameter name in api.py
    // Do NOT set Content-Type here: the browser adds it with the correct multipart boundary.
    xhr.open("POST", `${BASE_URL}/upload`);
    xhr.send(form);
  });
}

export async function getDocuments(): Promise<DocumentInfo[]> {
  const res = await fetch(`${BASE_URL}/documents`);
  const data = await handle<DocumentList>(res);
  return data.details?.length ? data.details : data.documents.map((name) => ({ name }));
}
