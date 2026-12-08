import type { ChatRequest, ChatResponse, DocumentList, UploadResult } from "./types";

const BASE_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";
// One place that turns HTTP errors into readable messages.
async function handle<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      if (body?.detail) {
        detail = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail);
      }
    } catch {
      /* response had no JSON body */
    }
    throw new Error(detail);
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
  if (!res.ok) {
    throw new Error(`Request failed (${res.status})`);
  }
  return res.json();
}

export async function uploadFiles(files: File[]): Promise<UploadResult[]> {
  const form = new FormData();
  files.forEach((f) => form.append("files", f)); // "files" must match the parameter name in api.py
  // Do NOT set Content-Type here: the browser adds it with the correct multipart boundary.
  const res = await fetch(`${BASE_URL}/upload`, { method: "POST", body: form });
  return handle<UploadResult[]>(res);
}

export async function getDocuments(): Promise<string[]> {
  const res = await fetch(`${BASE_URL}/documents`);
  const data = await handle<DocumentList>(res);
  return data.documents;
}