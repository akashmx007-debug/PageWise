// These mirror the Pydantic models in api.py. If the backend changes, TypeScript tells us.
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

export interface DocumentList {
  documents: string[];
}

// Frontend-only shape for one message on screen
export interface ChatMessage {
  id: string;
  role: Role;
  content: string;
  sources?: Source[];
  isError?: boolean;
}
