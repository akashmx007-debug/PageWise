// These mirror the Pydantic models in api.py. If the backend changes, TypeScript tells us.
import type { ParsedAnswer } from "./lib/citations";

export type Role = "user" | "assistant";

export interface Source {
  n: number;
  file: string;
  page: number;
  text: string;
}

export interface HistoryMessage {
  role: Role;
  content: string;
}

export interface ChatRequest {
  question: string;
  history: HistoryMessage[];
  source?: string | null;
}

export interface ChatResponse {
  answer: string;
  sources: Source[];
}

export interface UploadResult {
  filename: string;
  status: "added" | "already_indexed" | "error";
  chunks_added: number;
  message: string;
}

export interface DocumentInfo {
  name: string;
  pages?: number | null;
  passages?: number;
}

export interface DocumentList {
  documents: string[];
  details?: DocumentInfo[]; // missing when the API is older than this frontend
}

// ---------- Frontend only ----------

/** One question and what came back for it. */
export interface Turn {
  id: string;
  question: string;
  scope: string; // file name, or "" for all documents
  status: "pending" | "done" | "notFound" | "stopped" | "error";
  text?: string; // the answer exactly as the model wrote it
  answer?: ParsedAnswer;
  error?: { title: string; message: string };
}

/** One file on its way into the library. */
export interface Upload {
  id: string;
  name: string;
  size: number;
  status: "waiting" | "uploading" | "indexing" | "added" | "already_indexed" | "error";
  progress: number; // 0 to 1, while uploading
  message: string;
}
