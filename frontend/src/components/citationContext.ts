import { createContext } from "react";
import type { Citation } from "../lib/citations";

interface CitationState {
  citations: Citation[];
  active: number | null; // which citation of this answer is open in the reader
  linkId: (index: number) => string;
  open: (index: number) => void;
}

export const CitationContext = createContext<CitationState>({
  citations: [],
  active: null,
  linkId: String,
  open: () => {},
});
